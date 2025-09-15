import { NextRequest, NextResponse } from 'next/server'
import { MetricsService } from '@/lib/metrics'

export async function GET(request: NextRequest) {
  try {
    const cohortData = await MetricsService.getCohortAnalysis()

    return NextResponse.json({
      success: true,
      data: {
        cohorts: cohortData,
        count: cohortData.length
      }
    })

  } catch (error) {
    console.error('Error fetching cohort analysis:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}