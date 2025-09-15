import { NextRequest, NextResponse } from 'next/server'
import { DeleteObjectsCommand } from '@aws-sdk/client-s3'
import { s3Client } from '@/lib/s3'
import { kvStore } from '@/lib/kv'
import { GDPRCleanupService } from '@/lib/gdpr-cleanup'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const { 
      type = 'legacy', // 'legacy' for old temp files, 'gdpr' for GDPR compliance
      dryRun = false,
      maxAge = 24 // hours
    } = body

    if (type === 'gdpr') {
      // Execute GDPR compliance cleanup
      const result = await GDPRCleanupService.executeCleanup({
        dryRun,
        maxAge,
        batchSize: 100
      })

      return NextResponse.json({
        ok: true,
        type: 'gdpr',
        message: `GDPR cleanup completed${dryRun ? ' (dry run)' : ''}`,
        deletedSessions: result.deletedSessions,
        deletedS3Objects: result.deletedS3Objects,
        errors: result.errors
      })
    }

    // Legacy cleanup for temp faces (backward compatibility)
    // Get temp faces to delete from KV
    const tempFaces = await kvStore.spop('tempFaces', 500)
    
    if (tempFaces.length === 0) {
      return NextResponse.json({ 
        ok: true, 
        type: 'legacy',
        message: 'No temp files to clean up',
        deletedCount: 0 
      })
    }

    if (!dryRun) {
      // Delete objects from S3
      const deleteCommand = new DeleteObjectsCommand({
        Bucket: process.env.AWS_S3_TEMP_BUCKET || 'faceflip-temp',
        Delete: {
          Objects: tempFaces.map((key: string) => ({ Key: key }))
        }
      })

      const result = await s3Client.send(deleteCommand)

      // Log the cleanup
      console.log(`Legacy cleanup completed: ${result.Deleted?.length || 0} files deleted`)

      return NextResponse.json({ 
        ok: true, 
        type: 'legacy',
        message: 'Legacy cleanup completed successfully',
        deletedCount: result.Deleted?.length || 0 
      })
    } else {
      return NextResponse.json({ 
        ok: true, 
        type: 'legacy',
        message: `Legacy cleanup dry run - would delete ${tempFaces.length} files`,
        deletedCount: tempFaces.length 
      })
    }
    
  } catch (error) {
    console.error('Error in /api/cleanup:', error)
    return NextResponse.json(
      { error: 'Error during cleanup' },
      { status: 500 }
    )
  }
}

// For cron job endpoint (GET request)
export async function GET(request: NextRequest) {
  // Verify cron secret to prevent unauthorized access
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    )
  }

  return POST(request)
}