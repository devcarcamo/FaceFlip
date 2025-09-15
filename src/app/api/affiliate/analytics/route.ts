import { NextRequest, NextResponse } from 'next/server'
import { AffiliateService } from '@/lib/affiliate'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const startDateParam = searchParams.get('startDate')
    const endDateParam = searchParams.get('endDate')
    const userId = searchParams.get('userId')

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

    // If userId is provided, get user-specific conversions
    if (userId) {
      const userConversions = await AffiliateService.getUserConversions(userId)
      return NextResponse.json({
        success: true,
        data: {
          userId,
          conversions: userConversions,
          totalConversions: userConversions.length,
          totalRevenue: userConversions.reduce((sum, conv) => sum + conv.amount, 0),
          totalCommissions: userConversions.reduce((sum, conv) => sum + conv.commission, 0)
        }
      })
    }

    // Get overall conversion metrics
    const metrics = await AffiliateService.getConversionMetrics(startDate, endDate)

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
    console.error('Error fetching affiliate analytics:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}