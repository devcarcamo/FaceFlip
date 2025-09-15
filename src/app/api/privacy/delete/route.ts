import { NextRequest, NextResponse } from 'next/server'
import { PrivacyService } from '@/lib/privacy-service'

/**
 * Delete user data immediately (GDPR right to be forgotten)
 * POST /api/privacy/delete
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, confirmDeletion } = body

    if (!userId) {
      return NextResponse.json(
        { error: 'userId is required' },
        { status: 400 }
      )
    }

    if (!confirmDeletion) {
      return NextResponse.json(
        { error: 'confirmDeletion must be true to proceed with data deletion' },
        { status: 400 }
      )
    }

    // TODO: Add authentication check to ensure user can only delete their own data
    // TODO: Add additional confirmation mechanisms (email verification, etc.)

    console.log(`[PRIVACY-API] Processing deletion request for user: ${userId}`)

    const deletionResult = await PrivacyService.deleteUserData(userId)

    if (!deletionResult.success) {
      return NextResponse.json(
        { 
          error: 'Failed to delete user data',
          details: deletionResult.errors
        },
        { status: 500 }
      )
    }

    return NextResponse.json({
      ok: true,
      message: 'User data has been permanently deleted',
      deletedAt: new Date().toISOString(),
      deletedData: deletionResult.deletedData,
      warnings: deletionResult.errors.length > 0 ? deletionResult.errors : undefined
    })

  } catch (error) {
    console.error('Error in privacy deletion endpoint:', error)
    return NextResponse.json(
      { 
        error: 'Failed to process deletion request',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}