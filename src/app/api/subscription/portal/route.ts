import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { createCustomerPortalSession } from '@/lib/subscription'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, returnUrl } = body

    // Get current user for authorization
    const currentUser = await getCurrentUser()
    
    if (!currentUser) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401 }
      )
    }

    // Use current user ID if no userId provided, or verify authorization
    const targetUserId = userId || currentUser.id
    
    // Only allow users to access their own subscription portal
    if (currentUser.id !== targetUserId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }

    const defaultReturnUrl = `${request.headers.get('origin') || 'http://localhost:3000'}/profile`
    const portalUrl = await createCustomerPortalSession(
      targetUserId, 
      returnUrl || defaultReturnUrl
    )

    return NextResponse.json({ url: portalUrl })

  } catch (error) {
    console.error('Error creating customer portal session:', error)
    return NextResponse.json(
      { error: 'Failed to create portal session' },
      { status: 500 }
    )
  }
}