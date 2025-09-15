import { PrismaClient } from '@prisma/client'
import { DeleteObjectsCommand } from '@aws-sdk/client-s3'
import { s3Client } from '@/lib/s3'

const prisma = new PrismaClient()

export interface CleanupResult {
  deletedSessions: number
  deletedS3Objects: number
  errors: string[]
}

export interface CleanupOptions {
  dryRun?: boolean
  batchSize?: number
  maxAge?: number // hours
}

/**
 * GDPR Compliance Service for automatic data cleanup
 * Handles deletion of expired user data according to GDPR requirements
 */
export class GDPRCleanupService {
  private static readonly DEFAULT_MAX_AGE = 24 // 24 hours
  private static readonly DEFAULT_BATCH_SIZE = 100

  /**
   * Execute automatic cleanup of expired data
   * @param options Cleanup configuration options
   * @returns Promise<CleanupResult>
   */
  static async executeCleanup(options: CleanupOptions = {}): Promise<CleanupResult> {
    const {
      dryRun = false,
      batchSize = this.DEFAULT_BATCH_SIZE,
      maxAge = this.DEFAULT_MAX_AGE
    } = options

    const result: CleanupResult = {
      deletedSessions: 0,
      deletedS3Objects: 0,
      errors: []
    }

    try {
      console.log(`[GDPR-CLEANUP] Starting cleanup process (dryRun: ${dryRun}, maxAge: ${maxAge}h)`)

      // Calculate cutoff date
      const cutoffDate = new Date()
      cutoffDate.setHours(cutoffDate.getHours() - maxAge)

      // Find expired sessions with S3 keys
      const expiredSessions = await prisma.session.findMany({
        where: {
          createdAt: {
            lt: cutoffDate
          },
          s3Key: {
            not: null
          }
        },
        select: {
          id: true,
          s3Key: true,
          createdAt: true
        },
        take: batchSize
      })

      console.log(`[GDPR-CLEANUP] Found ${expiredSessions.length} expired sessions`)

      if (expiredSessions.length === 0) {
        console.log('[GDPR-CLEANUP] No expired sessions found')
        return result
      }

      // Extract S3 keys for deletion
      const s3Keys = expiredSessions
        .map(session => session.s3Key)
        .filter((key): key is string => key !== null)

      if (!dryRun && s3Keys.length > 0) {
        // Delete S3 objects
        try {
          const deleteResult = await this.deleteS3Objects(s3Keys)
          result.deletedS3Objects = deleteResult.deletedCount
          
          if (deleteResult.errors.length > 0) {
            result.errors.push(...deleteResult.errors)
          }
        } catch (error) {
          const errorMsg = `Failed to delete S3 objects: ${error instanceof Error ? error.message : 'Unknown error'}`
          result.errors.push(errorMsg)
          console.error('[GDPR-CLEANUP]', errorMsg)
        }

        // Delete sessions from database (cascade will handle related data)
        try {
          const deleteSessionsResult = await prisma.session.deleteMany({
            where: {
              id: {
                in: expiredSessions.map(s => s.id)
              }
            }
          })
          result.deletedSessions = deleteSessionsResult.count
        } catch (error) {
          const errorMsg = `Failed to delete sessions: ${error instanceof Error ? error.message : 'Unknown error'}`
          result.errors.push(errorMsg)
          console.error('[GDPR-CLEANUP]', errorMsg)
        }

        // Log cleanup operation
        await this.logCleanupOperation(s3Keys, result.deletedSessions)
      } else {
        console.log(`[GDPR-CLEANUP] DRY RUN - Would delete ${s3Keys.length} S3 objects and ${expiredSessions.length} sessions`)
        result.deletedSessions = expiredSessions.length
        result.deletedS3Objects = s3Keys.length
      }

      console.log(`[GDPR-CLEANUP] Cleanup completed: ${result.deletedSessions} sessions, ${result.deletedS3Objects} S3 objects`)
      return result

    } catch (error) {
      const errorMsg = `Cleanup process failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      result.errors.push(errorMsg)
      console.error('[GDPR-CLEANUP]', errorMsg)
      return result
    }
  }

  /**
   * Delete objects from S3 bucket
   * @param s3Keys Array of S3 object keys to delete
   * @returns Promise with deletion results
   */
  private static async deleteS3Objects(s3Keys: string[]): Promise<{
    deletedCount: number
    errors: string[]
  }> {
    const errors: string[] = []
    let deletedCount = 0

    try {
      const bucketName = process.env.AWS_S3_TEMP_BUCKET || 'faceflip-temp'
      
      // AWS S3 allows max 1000 objects per delete request
      const chunks = this.chunkArray(s3Keys, 1000)

      for (const chunk of chunks) {
        try {
          const deleteCommand = new DeleteObjectsCommand({
            Bucket: bucketName,
            Delete: {
              Objects: chunk.map(key => ({ Key: key })),
              Quiet: false // Get detailed response
            }
          })

          const result = await s3Client.send(deleteCommand)
          
          deletedCount += result.Deleted?.length || 0
          
          // Log any errors from S3
          if (result.Errors && result.Errors.length > 0) {
            result.Errors.forEach(error => {
              errors.push(`S3 Error for key ${error.Key}: ${error.Code} - ${error.Message}`)
            })
          }

        } catch (error) {
          errors.push(`Failed to delete S3 chunk: ${error instanceof Error ? error.message : 'Unknown error'}`)
        }
      }

    } catch (error) {
      errors.push(`S3 deletion setup failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }

    return { deletedCount, errors }
  }

  /**
   * Log cleanup operation for audit purposes
   * @param s3Keys Array of deleted S3 keys
   * @param sessionCount Number of deleted sessions
   */
  private static async logCleanupOperation(s3Keys: string[], sessionCount: number): Promise<void> {
    try {
      await prisma.cleanupLog.create({
        data: {
          s3Keys: JSON.stringify(s3Keys),
          count: sessionCount,
          executedAt: new Date()
        }
      })
      console.log(`[GDPR-CLEANUP] Audit log created: ${sessionCount} sessions, ${s3Keys.length} S3 objects`)
    } catch (error) {
      console.error('[GDPR-CLEANUP] Failed to create audit log:', error)
    }
  }

  /**
   * Get cleanup statistics for admin dashboard
   * @param days Number of days to look back
   * @returns Promise with cleanup statistics
   */
  static async getCleanupStats(days: number = 30): Promise<{
    totalCleanups: number
    totalSessionsDeleted: number
    totalS3ObjectsDeleted: number
    lastCleanup?: Date
  }> {
    try {
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - days)

      const logs = await prisma.cleanupLog.findMany({
        where: {
          executedAt: {
            gte: cutoffDate
          }
        },
        orderBy: {
          executedAt: 'desc'
        }
      })

      const totalSessionsDeleted = logs.reduce((sum, log) => sum + log.count, 0)
      const totalS3ObjectsDeleted = logs.reduce((sum, log) => {
        try {
          const s3Keys = JSON.parse(log.s3Keys)
          return sum + (Array.isArray(s3Keys) ? s3Keys.length : 0)
        } catch {
          return sum
        }
      }, 0)

      return {
        totalCleanups: logs.length,
        totalSessionsDeleted,
        totalS3ObjectsDeleted,
        lastCleanup: logs.length > 0 ? logs[0].executedAt : undefined
      }

    } catch (error) {
      console.error('[GDPR-CLEANUP] Failed to get cleanup stats:', error)
      return {
        totalCleanups: 0,
        totalSessionsDeleted: 0,
        totalS3ObjectsDeleted: 0
      }
    }
  }

  /**
   * Utility function to chunk array into smaller arrays
   * @param array Array to chunk
   * @param size Chunk size
   * @returns Array of chunks
   */
  private static chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = []
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size))
    }
    return chunks
  }

  /**
   * Clean up specific user data immediately (for user-requested deletion)
   * @param userId User ID to clean up
   * @returns Promise<CleanupResult>
   */
  static async cleanupUserData(userId: string): Promise<CleanupResult> {
    const result: CleanupResult = {
      deletedSessions: 0,
      deletedS3Objects: 0,
      errors: []
    }

    try {
      console.log(`[GDPR-CLEANUP] Starting immediate cleanup for user: ${userId}`)

      // Find user's sessions with S3 keys
      const userSessions = await prisma.session.findMany({
        where: {
          userId: userId,
          s3Key: {
            not: null
          }
        },
        select: {
          id: true,
          s3Key: true
        }
      })

      if (userSessions.length === 0) {
        console.log(`[GDPR-CLEANUP] No sessions with S3 data found for user: ${userId}`)
        return result
      }

      // Extract S3 keys
      const s3Keys = userSessions
        .map(session => session.s3Key)
        .filter((key): key is string => key !== null)

      // Delete S3 objects
      if (s3Keys.length > 0) {
        try {
          const deleteResult = await this.deleteS3Objects(s3Keys)
          result.deletedS3Objects = deleteResult.deletedCount
          
          if (deleteResult.errors.length > 0) {
            result.errors.push(...deleteResult.errors)
          }
        } catch (error) {
          const errorMsg = `Failed to delete user S3 objects: ${error instanceof Error ? error.message : 'Unknown error'}`
          result.errors.push(errorMsg)
        }
      }

      // Delete user's sessions (cascade will handle related data)
      try {
        const deleteResult = await prisma.session.deleteMany({
          where: {
            userId: userId
          }
        })
        result.deletedSessions = deleteResult.count
      } catch (error) {
        const errorMsg = `Failed to delete user sessions: ${error instanceof Error ? error.message : 'Unknown error'}`
        result.errors.push(errorMsg)
      }

      // Log the user-specific cleanup
      await this.logCleanupOperation(s3Keys, result.deletedSessions)

      console.log(`[GDPR-CLEANUP] User cleanup completed: ${result.deletedSessions} sessions, ${result.deletedS3Objects} S3 objects`)
      return result

    } catch (error) {
      const errorMsg = `User cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      result.errors.push(errorMsg)
      console.error('[GDPR-CLEANUP]', errorMsg)
      return result
    }
  }
}