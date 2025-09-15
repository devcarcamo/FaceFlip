import { NextRequest, NextResponse } from 'next/server'
import { GDPRCleanupService } from '@/lib/gdpr-cleanup'

/**
 * Admin endpoint for manual GDPR cleanup operations
 * Requires admin authentication
 */
export async function POST(request: NextRequest) {
  try {
    // TODO: Add admin authentication check here
    // For now, we'll use a simple admin key check
    const authHeader = request.headers.get('authorization')
    const adminKey = process.env.ADMIN_SECRET_KEY

    if (!adminKey || authHeader !== `Bearer ${adminKey}`) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { 
      action,
      dryRun = false,
      maxAge = 24,
      batchSize = 100,
      userId 
    } = body

    switch (action) {
      case 'cleanup':
        // Execute general GDPR cleanup
        const result = await GDPRCleanupService.executeCleanup({
          dryRun,
          maxAge,
          batchSize
        })

        return NextResponse.json({
          ok: true,
          action: 'cleanup',
          dryRun,
          result
        })

      case 'cleanup-user':
        // Clean up specific user data
        if (!userId) {
          return NextResponse.json(
            { error: 'userId is required for user cleanup' },
            { status: 400 }
          )
        }

        const userResult = await GDPRCleanupService.cleanupUserData(userId)

        return NextResponse.json({
          ok: true,
          action: 'cleanup-user',
          userId,
          result: userResult
        })

      case 'stats':
        // Get cleanup statistics
        const days = body.days || 30
        const stats = await GDPRCleanupService.getCleanupStats(days)

        return NextResponse.json({
          ok: true,
          action: 'stats',
          days,
          stats
        })

      default:
        return NextResponse.json(
          { error: 'Invalid action. Supported actions: cleanup, cleanup-user, stats' },
          { status: 400 }
        )
    }

  } catch (error) {
    console.error('Error in admin cleanup endpoint:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

/**
 * Get cleanup statistics (GET request)
 */
export async function GET(request: NextRequest) {
  try {
    // Check admin authentication
    const authHeader = request.headers.get('authorization')
    const adminKey = process.env.ADMIN_SECRET_KEY

    if (!adminKey || authHeader !== `Bearer ${adminKey}`) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const url = new URL(request.url)
    const days = parseInt(url.searchParams.get('days') || '30')

    const stats = await GDPRCleanupService.getCleanupStats(days)

    return NextResponse.json({
      ok: true,
      days,
      stats
    })

  } catch (error) {
    console.error('Error getting cleanup stats:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}