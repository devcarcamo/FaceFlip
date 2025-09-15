import { NextRequest, NextResponse } from 'next/server'
import { GDPRCleanupService } from '@/lib/gdpr-cleanup'

/**
 * Cron job endpoint for automatic GDPR compliance cleanup
 * Should be called daily by Vercel Cron or external cron service
 * 
 * To set up in Vercel:
 * 1. Add to vercel.json:
 * {
 *   "crons": [
 *     {
 *       "path": "/api/cron/gdpr-cleanup",
 *       "schedule": "0 2 * * *"
 *     }
 *   ]
 * }
 * 
 * 2. Set CRON_SECRET environment variable
 */
export async function GET(request: NextRequest) {
  try {
    // Verify cron secret to prevent unauthorized access
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET

    if (!cronSecret) {
      console.error('[GDPR-CRON] CRON_SECRET not configured')
      return NextResponse.json(
        { error: 'Cron secret not configured' },
        { status: 500 }
      )
    }

    if (authHeader !== `Bearer ${cronSecret}`) {
      console.warn('[GDPR-CRON] Unauthorized cron access attempt')
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    console.log('[GDPR-CRON] Starting scheduled GDPR cleanup')

    // Execute GDPR cleanup with default settings
    const result = await GDPRCleanupService.executeCleanup({
      dryRun: false,
      maxAge: 24, // 24 hours as per GDPR requirements
      batchSize: 200 // Larger batch for cron job
    })

    // Log results
    console.log(`[GDPR-CRON] Cleanup completed:`, {
      deletedSessions: result.deletedSessions,
      deletedS3Objects: result.deletedS3Objects,
      errors: result.errors.length
    })

    // Return success response
    return NextResponse.json({
      ok: true,
      timestamp: new Date().toISOString(),
      result: {
        deletedSessions: result.deletedSessions,
        deletedS3Objects: result.deletedS3Objects,
        errorCount: result.errors.length,
        errors: result.errors
      }
    })

  } catch (error) {
    console.error('[GDPR-CRON] Cleanup failed:', error)
    
    return NextResponse.json(
      { 
        error: 'Cleanup failed',
        timestamp: new Date().toISOString(),
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// Also support POST for manual triggering
export async function POST(request: NextRequest) {
  return GET(request)
}