import { db } from './db'
import { User } from '@prisma/client'
import Stripe from 'stripe'

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY is not defined')
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-08-27.basil'
  })
}

export interface SubscriptionStatus {
  isPro: boolean
  expiresAt?: Date
  cancelAtPeriodEnd: boolean
  stripeSubscriptionId?: string
  status?: string
}

// Get subscription status from database
export async function getSubscriptionStatus(userId: string): Promise<SubscriptionStatus> {
  const user = await db.user.findUnique({
    where: { id: userId }
  })

  if (!user) {
    throw new Error('User not found')
  }

  // Basic status from database
  const basicStatus: SubscriptionStatus = {
    isPro: user.isPro && user.proExpiresAt && user.proExpiresAt > new Date(),
    expiresAt: user.proExpiresAt || undefined,
    cancelAtPeriodEnd: false
  }

  // If user has Stripe customer ID, get real-time status
  if (user.stripeCustomerId) {
    try {
      const realtimeStatus = await getRealtimeSubscriptionStatus(user.stripeCustomerId)
      return { ...basicStatus, ...realtimeStatus }
    } catch (error) {
      console.error('Error getting realtime subscription status:', error)
      // Fall back to database status
    }
  }

  return basicStatus
}

// Get real-time subscription status from Stripe
export async function getRealtimeSubscriptionStatus(stripeCustomerId: string): Promise<Partial<SubscriptionStatus>> {
  const stripe = getStripe()

  try {
    const subscriptions = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      status: 'all',
      limit: 1
    })

    if (subscriptions.data.length === 0) {
      return {
        isPro: false,
        cancelAtPeriodEnd: false
      }
    }

    const subscription = subscriptions.data[0]
    const isActive = subscription.status === 'active'
    const expiresAt = new Date(subscription.current_period_end * 1000)

    return {
      isPro: isActive,
      expiresAt: isActive ? expiresAt : undefined,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      stripeSubscriptionId: subscription.id,
      status: subscription.status
    }

  } catch (error) {
    console.error('Error fetching subscription from Stripe:', error)
    throw error
  }
}

// Sync subscription status from Stripe to database
export async function syncSubscriptionStatus(userId: string): Promise<SubscriptionStatus> {
  const user = await db.user.findUnique({
    where: { id: userId }
  })

  if (!user || !user.stripeCustomerId) {
    throw new Error('User not found or no Stripe customer ID')
  }

  const realtimeStatus = await getRealtimeSubscriptionStatus(user.stripeCustomerId)

  // Update database with real-time status
  await db.user.update({
    where: { id: userId },
    data: {
      isPro: realtimeStatus.isPro || false,
      proExpiresAt: realtimeStatus.expiresAt || null
    }
  })

  return {
    isPro: realtimeStatus.isPro || false,
    expiresAt: realtimeStatus.expiresAt,
    cancelAtPeriodEnd: realtimeStatus.cancelAtPeriodEnd || false,
    stripeSubscriptionId: realtimeStatus.stripeSubscriptionId,
    status: realtimeStatus.status
  }
}

// Create Stripe customer portal session
export async function createCustomerPortalSession(userId: string, returnUrl: string): Promise<string> {
  const stripe = getStripe()
  
  const user = await db.user.findUnique({
    where: { id: userId }
  })

  if (!user || !user.stripeCustomerId) {
    throw new Error('User not found or no Stripe customer ID')
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: returnUrl
  })

  return session.url
}

// Cancel subscription
export async function cancelSubscription(userId: string): Promise<void> {
  const user = await db.user.findUnique({
    where: { id: userId }
  })

  if (!user || !user.stripeCustomerId) {
    throw new Error('User not found or no Stripe customer ID')
  }

  const stripe = getStripe()
  const subscriptions = await stripe.subscriptions.list({
    customer: user.stripeCustomerId,
    status: 'active',
    limit: 1
  })

  if (subscriptions.data.length > 0) {
    const subscription = subscriptions.data[0]
    await stripe.subscriptions.update(subscription.id, {
      cancel_at_period_end: true
    })
  }
}

// Reactivate subscription
export async function reactivateSubscription(userId: string): Promise<void> {
  const user = await db.user.findUnique({
    where: { id: userId }
  })

  if (!user || !user.stripeCustomerId) {
    throw new Error('User not found or no Stripe customer ID')
  }

  const stripe = getStripe()
  const subscriptions = await stripe.subscriptions.list({
    customer: user.stripeCustomerId,
    status: 'active',
    limit: 1
  })

  if (subscriptions.data.length > 0) {
    const subscription = subscriptions.data[0]
    await stripe.subscriptions.update(subscription.id, {
      cancel_at_period_end: false
    })
  }
}