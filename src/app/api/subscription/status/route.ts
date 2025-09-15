import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getSubscriptionStatus, syncSubscriptionStatus } from '@/lib/subscription'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const sync = searchParams.get('sync') === 'true'

    // Get current user for authorization
    const currentUser = await getCurrentUser()
    
    // Use current user ID if no userId provided, or verify authorization
    const targetUserId = userId || currentUser?.id
    
    if (!targetUserId) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401 }
      )
    }

    // Only allow users to access their own subscription status
    if (currentUser?.id !== targetUserId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }

    let status
    if (sync) {
      // Sync with Stripe and get real-time status
      status = await syncSubscriptionStatus(targetUserId)
    } else {
      // Get status from database (faster)
      status = await getSubscriptionStatus(targetUserId)
    }

    return NextResponse.json({ status })

  } catch (error) {
    console.error('Error getting subscription status:', error)
    return NextResponse.json(
      { error: 'Failed to get subscription status' },
      { status: 500 }
    )
  }
}