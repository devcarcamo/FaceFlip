import { NextRequest, NextResponse } from 'next/server'
import { DeleteObjectsCommand } from '@aws-sdk/client-s3'
import { s3Client, mockKV } from '@/lib/s3'

export async function POST(request: NextRequest) {
  try {
    // This would typically be called by a cron job at 02:00 UTC
    // For now, we'll make it manually triggerable

    // Get temp faces to delete from KV
    const tempFaces = await mockKV.spop('tempFaces', 500)
    
    if (tempFaces.length === 0) {
      return NextResponse.json({ 
        ok: true, 
        message: 'No temp files to clean up',
        deletedCount: 0 
      })
    }

    // Delete objects from S3
    const deleteCommand = new DeleteObjectsCommand({
      Bucket: process.env.AWS_S3_TEMP_BUCKET || 'faceflip-temp',
      Delete: {
        Objects: tempFaces.map((key: string) => ({ Key: key }))
      }
    })

    const result = await s3Client.send(deleteCommand)

    // Log the cleanup
    console.log(`Cleanup completed: ${result.Deleted?.length || 0} files deleted`)

    return NextResponse.json({ 
      ok: true, 
      message: 'Cleanup completed successfully',
      deletedCount: result.Deleted?.length || 0 
    })
    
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