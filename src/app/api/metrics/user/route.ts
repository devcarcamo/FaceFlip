import { NextRequest, NextResponse } from 'next/server'
import { MetricsService } from '@/lib/metrics'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    const metrics = await MetricsService.getUserMetrics(userId)

    if (!metrics) {
      return NextResponse.json(
        { error: 'User metrics not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: metrics
    })

  } catch (error) {
    console.error('Error fetching user metrics:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}