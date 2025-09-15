import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { db } from '@/lib/db'
import { headers } from 'next/headers'

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY is not defined')
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-08-27.basil'
  })
}

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe()
    const body = await request.text()
    const headersList = await headers()
    const signature = headersList.get('stripe-signature')

    if (!signature) {
      console.error('Missing Stripe signature')
      return NextResponse.json(
        { error: 'Missing signature' },
        { status: 400 }
      )
    }

    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      console.error('Missing STRIPE_WEBHOOK_SECRET')
      return NextResponse.json(
        { error: 'Webhook secret not configured' },
        { status: 500 }
      )
    }

    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(
        body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      )
    } catch (err) {
      console.error('Webhook signature verification failed:', err)
      return NextResponse.json(
        { error: 'Invalid signature' },
        { status: 400 }
      )
    }

    console.log('Received Stripe webhook:', event.type)

    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session)
        break

      case 'customer.subscription.created':
        await handleSubscriptionCreated(event.data.object as Stripe.Subscription)
        break

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription)
        break

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription)
        break

      case 'invoice.payment_succeeded':
        await handlePaymentSucceeded(event.data.object as Stripe.Invoice)
        break

      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.Invoice)
        break

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })

  } catch (error) {
    console.error('Error processing webhook:', error)
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    )
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  try {
    const uid = session.metadata?.uid
    if (!uid) {
      console.error('No UID in checkout session metadata')
      return
    }

    // Find user by session UID or create if needed
    let user = await db.user.findFirst({
      where: {
        OR: [
          { id: uid },
          { sessions: { some: { uid: uid } } }
        ]
      }
    })

    if (!user) {
      // Create user from session data
      const sessionRecord = await db.session.findUnique({
        where: { uid: uid }
      })

      if (sessionRecord) {
        user = await db.user.create({
          data: {
            email: session.customer_details?.email || null,
            name: session.customer_details?.name || null,
            stripeCustomerId: session.customer as string,
            isPro: false, // Will be updated when subscription is created
            dailySwipes: 0
          }
        })

        // Link session to user
        await db.session.update({
          where: { uid: uid },
          data: { userId: user.id }
        })
      }
    } else if (!user.stripeCustomerId) {
      // Update existing user with Stripe customer ID
      await db.user.update({
        where: { id: user.id },
        data: {
          stripeCustomerId: session.customer as string,
          email: user.email || session.customer_details?.email || null,
          name: user.name || session.customer_details?.name || null
        }
      })
    }

    // Create payment record
    if (user) {
      await db.payment.create({
        data: {
          userId: user.id,
          stripeSessionId: session.id,
          stripePaymentIntentId: session.payment_intent as string,
          amount: (session.amount_total || 0) / 100, // Convert from cents
          currency: session.currency || 'eur',
          status: 'succeeded',
          subscriptionId: session.subscription as string
        }
      })
    }

    console.log('Checkout completed for user:', user?.id)

  } catch (error) {
    console.error('Error handling checkout completed:', error)
  }
}

async function handleSubscriptionCreated(subscription: Stripe.Subscription) {
  try {
    const user = await db.user.findUnique({
      where: { stripeCustomerId: subscription.customer as string }
    })

    if (!user) {
      console.error('User not found for subscription:', subscription.id)
      return
    }

    // Calculate expiration date
    const expiresAt = new Date(subscription.current_period_end * 1000)

    await db.user.update({
      where: { id: user.id },
      data: {
        isPro: subscription.status === 'active',
        proExpiresAt: expiresAt
      }
    })

    console.log('Subscription created for user:', user.id, 'expires:', expiresAt)

  } catch (error) {
    console.error('Error handling subscription created:', error)
  }
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  try {
    const user = await db.user.findUnique({
      where: { stripeCustomerId: subscription.customer as string }
    })

    if (!user) {
      console.error('User not found for subscription:', subscription.id)
      return
    }

    const expiresAt = new Date(subscription.current_period_end * 1000)
    const isActive = subscription.status === 'active'

    await db.user.update({
      where: { id: user.id },
      data: {
        isPro: isActive,
        proExpiresAt: isActive ? expiresAt : null
      }
    })

    console.log('Subscription updated for user:', user.id, 'status:', subscription.status)

  } catch (error) {
    console.error('Error handling subscription updated:', error)
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  try {
    const user = await db.user.findUnique({
      where: { stripeCustomerId: subscription.customer as string }
    })

    if (!user) {
      console.error('User not found for subscription:', subscription.id)
      return
    }

    await db.user.update({
      where: { id: user.id },
      data: {
        isPro: false,
        proExpiresAt: null
      }
    })

    console.log('Subscription deleted for user:', user.id)

  } catch (error) {
    console.error('Error handling subscription deleted:', error)
  }
}

async function handlePaymentSucceeded(invoice: Stripe.Invoice) {
  try {
    const user = await db.user.findUnique({
      where: { stripeCustomerId: invoice.customer as string }
    })

    if (!user) {
      console.error('User not found for invoice:', invoice.id)
      return
    }

    // Update payment record if exists
    await db.payment.updateMany({
      where: {
        userId: user.id,
        subscriptionId: invoice.subscription as string
      },
      data: {
        status: 'succeeded'
      }
    })

    console.log('Payment succeeded for user:', user.id)

  } catch (error) {
    console.error('Error handling payment succeeded:', error)
  }
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  try {
    const user = await db.user.findUnique({
      where: { stripeCustomerId: invoice.customer as string }
    })

    if (!user) {
      console.error('User not found for invoice:', invoice.id)
      return
    }

    // Update payment record if exists
    await db.payment.updateMany({
      where: {
        userId: user.id,
        subscriptionId: invoice.subscription as string
      },
      data: {
        status: 'failed'
      }
    })

    console.log('Payment failed for user:', user.id)

  } catch (error) {
    console.error('Error handling payment failed:', error)
  }
}