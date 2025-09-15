import { NextRequest, NextResponse } from 'next/server'
import { PrivacyService } from '@/lib/privacy-service'

/**
 * Export user data for GDPR compliance
 * POST /api/privacy/export
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId } = body

    if (!userId) {
      return NextResponse.json(
        { error: 'userId is required' },
        { status: 400 }
      )
    }

    // TODO: Add authentication check to ensure user can only export their own data
    // For now, we'll assume the request is authenticated

    const exportData = await PrivacyService.exportUserData(userId)

    if (!exportData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Return data as JSON with appropriate headers
    return NextResponse.json({
      ok: true,
      exportedAt: new Date().toISOString(),
      data: exportData
    }, {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="faceflip-data-export-${userId}-${new Date().toISOString().split('T')[0]}.json"`
      }
    })

  } catch (error) {
    console.error('Error in privacy export endpoint:', error)
    return NextResponse.json(
      { 
        error: 'Failed to export user data',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

/**
 * Get user privacy information
 * GET /api/privacy/export?userId=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { error: 'userId parameter is required' },
        { status: 400 }
      )
    }

    // TODO: Add authentication check

    const privacyInfo = await PrivacyService.getUserPrivacyInfo(userId)

    if (!privacyInfo) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      ok: true,
      userId,
      privacyInfo
    })

  } catch (error) {
    console.error('Error getting privacy info:', error)
    return NextResponse.json(
      { 
        error: 'Failed to get privacy information',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}