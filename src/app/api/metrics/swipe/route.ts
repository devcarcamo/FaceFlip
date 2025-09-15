import { NextRequest, NextResponse } from 'next/server'
import { MetricsService } from '@/lib/metrics'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { sessionId, userId, lookId, action, decisionTime } = body

    // Validate required fields
    if (!sessionId || !lookId || !action) {
      return NextResponse.json(
        { error: 'Missing required fields: sessionId, lookId, action' },
        { status: 400 }
      )
    }

    // Validate action
    if (!['like', 'dislike'].includes(action)) {
      return NextResponse.json(
        { error: 'Action must be either "like" or "dislike"' },
        { status: 400 }
      )
    }

    // Validate decision time
    const validDecisionTime = typeof decisionTime === 'number' && decisionTime > 0 
      ? decisionTime 
      : 1000 // Default to 1 second if not provided or invalid

    // Record the swipe metrics
    await MetricsService.recordSwipe({
      sessionId,
      userId: userId || undefined,
      lookId,
      action,
      decisionTime: validDecisionTime,
      timestamp: new Date()
    })

    // Update user's last swipe date if logged in
    if (userId) {
      await MetricsService.updateLastSwipeDate(userId)
    }

    return NextResponse.json({
      success: true,
      message: 'Swipe metrics recorded successfully'
    })

  } catch (error) {
    console.error('Error recording swipe metrics:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}