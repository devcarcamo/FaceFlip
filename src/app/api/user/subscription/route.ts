import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getSubscriptionStatus } from '@/lib/subscription'

export async function GET() {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json({
        isPro: false,
        expiresAt: null,
        cancelAtPeriodEnd: false
      })
    }

    const subscriptionStatus = await getSubscriptionStatus(user.id)
    
    return NextResponse.json(subscriptionStatus)

  } catch (error) {
    console.error('Error in /api/user/subscription:', error)
    return NextResponse.json(
      { error: 'Error checking subscription status' },
      { status: 500 }
    )
  }
}