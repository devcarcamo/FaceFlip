import { NextRequest, NextResponse } from 'next/server'
import { MetricsService } from '@/lib/metrics'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const limitParam = searchParams.get('limit')
    const limit = limitParam ? parseInt(limitParam, 10) : 10

    // Validate limit
    if (isNaN(limit) || limit < 1 || limit > 100) {
      return NextResponse.json(
        { error: 'Limit must be a number between 1 and 100' },
        { status: 400 }
      )
    }

    const topLooks = await MetricsService.getTopLooks(limit)

    return NextResponse.json({
      success: true,
      data: {
        topLooks,
        count: topLooks.length
      }
    })

  } catch (error) {
    console.error('Error fetching top looks:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}