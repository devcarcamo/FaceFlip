import { NextRequest, NextResponse } from 'next/server'
import { MetricsService } from '@/lib/metrics'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const startDateParam = searchParams.get('startDate')
    const endDateParam = searchParams.get('endDate')

    // Parse date parameters
    const startDate = startDateParam ? new Date(startDateParam) : undefined
    const endDate = endDateParam ? new Date(endDateParam) : undefined

    // Validate dates
    if (startDate && isNaN(startDate.getTime())) {
      return NextResponse.json(
        { error: 'Invalid start date format' },
        { status: 400 }
      )
    }

    if (endDate && isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: 'Invalid end date format' },
        { status: 400 }
      )
    }

    // Get business metrics
    const metrics = await MetricsService.getBusinessMetrics(startDate, endDate)

    return NextResponse.json({
      success: true,
      data: {
        period: {
          startDate: startDate?.toISOString(),
          endDate: endDate?.toISOString()
        },
        metrics
      }
    })

  } catch (error) {
    console.error('Error fetching business metrics:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}