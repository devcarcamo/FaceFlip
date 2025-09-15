import { PrismaClient } from '@prisma/client'
import { GDPRCleanupService } from '@/lib/gdpr-cleanup'

const prisma = new PrismaClient()

export interface UserDataExport {
  user: {
    id: string
    email?: string
    name?: string
    createdAt: Date
    isPro: boolean
    proExpiresAt?: Date
  }
  sessions: Array<{
    id: string
    uid: string
    createdAt: Date
    expiresAt: Date
  }>
  likes: Array<{
    id: string
    lookId: string
    createdAt: Date
  }>
  affiliateClicks: Array<{
    id: string
    lookId: string
    clickedAt: Date
  }>
  conversions: Array<{
    id: string
    amount: number
    commission: number
    convertedAt: Date
  }>
  metrics?: {
    totalSwipes: number
    totalLikes: number
    totalClicks: number
    totalConversions: number
    avgDecisionTime: number
  }
}

export interface PrivacyDeletionResult {
  success: boolean
  deletedData: {
    sessions: number
    likes: number
    affiliateClicks: number
    conversions: number
    s3Objects: number
  }
  errors: string[]
}

/**
 * Privacy Service for GDPR compliance
 * Handles user data export and deletion requests
 */
export class PrivacyService {
  /**
   * Export all user data for GDPR compliance
   * @param userId User ID to export data for
   * @returns Promise<UserDataExport>
   */
  static async exportUserData(userId: string): Promise<UserDataExport | null> {
    try {
      console.log(`[PRIVACY] Exporting data for user: ${userId}`)

      // Get user data
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          sessions: {
            select: {
              id: true,
              uid: true,
              createdAt: true,
              expiresAt: true
            }
          },
          likes: {
            select: {
              id: true,
              lookId: true,
              createdAt: true
            }
          },
          affiliateClicks: {
            select: {
              id: true,
              lookId: true,
              clickedAt: true
            }
          },
          conversions: {
            select: {
              id: true,
              amount: true,
              commission: true,
              convertedAt: true
            }
          },
          metrics: {
            select: {
              totalSwipes: true,
              totalLikes: true,
              totalClicks: true,
              totalConversions: true,
              avgDecisionTime: true
            }
          }
        }
      })

      if (!user) {
        console.log(`[PRIVACY] User not found: ${userId}`)
        return null
      }

      // Format export data
      const exportData: UserDataExport = {
        user: {
          id: user.id,
          email: user.email || undefined,
          name: user.name || undefined,
          createdAt: user.createdAt,
          isPro: user.isPro,
          proExpiresAt: user.proExpiresAt || undefined
        },
        sessions: user.sessions,
        likes: user.likes,
        affiliateClicks: user.affiliateClicks,
        conversions: user.conversions,
        metrics: user.metrics || undefined
      }

      console.log(`[PRIVACY] Data export completed for user: ${userId}`)
      return exportData

    } catch (error) {
      console.error('[PRIVACY] Failed to export user data:', error)
      throw new Error(`Failed to export user data: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Delete all user data immediately (GDPR right to be forgotten)
   * @param userId User ID to delete data for
   * @returns Promise<PrivacyDeletionResult>
   */
  static async deleteUserData(userId: string): Promise<PrivacyDeletionResult> {
    const result: PrivacyDeletionResult = {
      success: false,
      deletedData: {
        sessions: 0,
        likes: 0,
        affiliateClicks: 0,
        conversions: 0,
        s3Objects: 0
      },
      errors: []
    }

    try {
      console.log(`[PRIVACY] Starting data deletion for user: ${userId}`)

      // Verify user exists
      const user = await prisma.user.findUnique({
        where: { id: userId }
      })

      if (!user) {
        result.errors.push('User not found')
        return result
      }

      // Use GDPR cleanup service to handle S3 deletion
      const cleanupResult = await GDPRCleanupService.cleanupUserData(userId)
      result.deletedData.sessions = cleanupResult.deletedSessions
      result.deletedData.s3Objects = cleanupResult.deletedS3Objects
      
      if (cleanupResult.errors.length > 0) {
        result.errors.push(...cleanupResult.errors)
      }

      // Delete user-specific data (sessions are already deleted by cleanup service)
      // Delete likes
      const deletedLikes = await prisma.like.deleteMany({
        where: { userId }
      })
      result.deletedData.likes = deletedLikes.count

      // Delete affiliate clicks
      const deletedClicks = await prisma.affiliateClick.deleteMany({
        where: { userId }
      })
      result.deletedData.affiliateClicks = deletedClicks.count

      // Delete conversions
      const deletedConversions = await prisma.conversion.deleteMany({
        where: { userId }
      })
      result.deletedData.conversions = deletedConversions.count

      // Delete user metrics (cascade should handle this, but explicit is better)
      await prisma.userMetrics.deleteMany({
        where: { userId }
      })

      // Finally, delete the user record itself
      await prisma.user.delete({
        where: { id: userId }
      })

      result.success = true
      console.log(`[PRIVACY] Data deletion completed for user: ${userId}`, result.deletedData)

    } catch (error) {
      const errorMsg = `Failed to delete user data: ${error instanceof Error ? error.message : 'Unknown error'}`
      result.errors.push(errorMsg)
      console.error('[PRIVACY]', errorMsg)
    }

    return result
  }

  /**
   * Get user's privacy settings and data summary
   * @param userId User ID
   * @returns Promise with user privacy information
   */
  static async getUserPrivacyInfo(userId: string): Promise<{
    dataRetentionDays: number
    totalSessions: number
    totalLikes: number
    totalClicks: number
    oldestData?: Date
    canRequestDeletion: boolean
  } | null> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          sessions: {
            select: { createdAt: true },
            orderBy: { createdAt: 'asc' },
            take: 1
          },
          _count: {
            select: {
              sessions: true,
              likes: true,
              affiliateClicks: true
            }
          }
        }
      })

      if (!user) {
        return null
      }

      return {
        dataRetentionDays: 1, // 24 hours as per GDPR policy
        totalSessions: user._count.sessions,
        totalLikes: user._count.likes,
        totalClicks: user._count.affiliateClicks,
        oldestData: user.sessions[0]?.createdAt,
        canRequestDeletion: true
      }

    } catch (error) {
      console.error('[PRIVACY] Failed to get user privacy info:', error)
      return null
    }
  }
}