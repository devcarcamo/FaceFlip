import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals'
import { PrismaClient } from '@prisma/client'
import { PrivacyService } from '@/lib/privacy-service'

// Mock GDPR cleanup service
jest.mock('@/lib/gdpr-cleanup', () => ({
  GDPRCleanupService: {
    cleanupUserData: jest.fn()
  }
}))

const { GDPRCleanupService } = require('@/lib/gdpr-cleanup')
const prisma = new PrismaClient()

describe('PrivacyService', () => {
  let testUser: any

  beforeEach(async () => {
    // Clean up test data in correct order (respecting foreign keys)
    await prisma.cleanupLog.deleteMany({})
    await prisma.userMetrics.deleteMany({})
    await prisma.conversion.deleteMany({})
    await prisma.affiliateClick.deleteMany({})
    await prisma.like.deleteMany({})
    await prisma.look.deleteMany({})
    await prisma.session.deleteMany({})
    await prisma.user.deleteMany({})

    // Create test user
    testUser = await prisma.user.create({
      data: {
        email: 'test@example.com',
        name: 'Test User',
        isPro: true,
        proExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
      }
    })

    // Reset mocks
    jest.clearAllMocks()
  })

  afterEach(async () => {
    // Clean up test data in correct order
    try {
      await prisma.cleanupLog.deleteMany({})
      await prisma.userMetrics.deleteMany({})
      await prisma.conversion.deleteMany({})
      await prisma.affiliateClick.deleteMany({})
      await prisma.like.deleteMany({})
      await prisma.look.deleteMany({})
      await prisma.session.deleteMany({})
      await prisma.user.deleteMany({})
    } catch (error) {
      console.error('Cleanup error:', error)
    }
  })

  describe('exportUserData', () => {
    it('should export complete user data', async () => {
      // Create test data
      const session = await prisma.session.create({
        data: {
          uid: 'test-session',
          userId: testUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          s3Key: 'test-image.jpg'
        }
      })

      const look = await prisma.look.create({
        data: {
          sessionId: session.id,
          externalId: 'look-1',
          description: 'Test look',
          keywords: 'casual',
          imageUrl: 'https://example.com/look1.jpg',
          affiliateUrl: 'https://example.com/buy1',
          commission: 0.1
        }
      })

      const like = await prisma.like.create({
        data: {
          userId: testUser.id,
          sessionId: session.id,
          lookId: look.id
        }
      })

      const affiliateClick = await prisma.affiliateClick.create({
        data: {
          userId: testUser.id,
          sessionId: session.id,
          lookId: look.id,
          ipAddress: '127.0.0.1'
        }
      })

      const conversion = await prisma.conversion.create({
        data: {
          userId: testUser.id,
          affiliateClickId: affiliateClick.id,
          orderId: 'order-123',
          amount: 99.99,
          commission: 9.99,
          commissionRate: 0.1
        }
      })

      const metrics = await prisma.userMetrics.create({
        data: {
          userId: testUser.id,
          totalSwipes: 50,
          totalLikes: 10,
          totalClicks: 5,
          totalConversions: 1,
          avgDecisionTime: 2.5
        }
      })

      // Export data
      const exportData = await PrivacyService.exportUserData(testUser.id)

      // Verify export structure
      expect(exportData).toBeDefined()
      expect(exportData!.user.id).toBe(testUser.id)
      expect(exportData!.user.email).toBe('test@example.com')
      expect(exportData!.user.name).toBe('Test User')
      expect(exportData!.user.isPro).toBe(true)

      expect(exportData!.sessions).toHaveLength(1)
      expect(exportData!.sessions[0].id).toBe(session.id)

      expect(exportData!.likes).toHaveLength(1)
      expect(exportData!.likes[0].id).toBe(like.id)

      expect(exportData!.affiliateClicks).toHaveLength(1)
      expect(exportData!.affiliateClicks[0].id).toBe(affiliateClick.id)

      expect(exportData!.conversions).toHaveLength(1)
      expect(exportData!.conversions[0].id).toBe(conversion.id)

      expect(exportData!.metrics).toBeDefined()
      expect(exportData!.metrics!.totalSwipes).toBe(50)
    })

    it('should return null for non-existent user', async () => {
      const exportData = await PrivacyService.exportUserData('non-existent-id')
      expect(exportData).toBeNull()
    })

    it('should handle user with no additional data', async () => {
      const exportData = await PrivacyService.exportUserData(testUser.id)

      expect(exportData).toBeDefined()
      expect(exportData!.user.id).toBe(testUser.id)
      expect(exportData!.sessions).toHaveLength(0)
      expect(exportData!.likes).toHaveLength(0)
      expect(exportData!.affiliateClicks).toHaveLength(0)
      expect(exportData!.conversions).toHaveLength(0)
      expect(exportData!.metrics).toBeUndefined()
    })
  })

  describe('deleteUserData', () => {
    it('should delete all user data successfully', async () => {
      // Create test data
      const session = await prisma.session.create({
        data: {
          uid: 'test-session',
          userId: testUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      })

      const look = await prisma.look.create({
        data: {
          sessionId: session.id,
          externalId: 'look-1',
          description: 'Test look',
          keywords: 'casual',
          imageUrl: 'https://example.com/look1.jpg',
          affiliateUrl: 'https://example.com/buy1',
          commission: 0.1
        }
      })

      await prisma.like.create({
        data: {
          userId: testUser.id,
          sessionId: session.id,
          lookId: look.id
        }
      })

      const affiliateClick = await prisma.affiliateClick.create({
        data: {
          userId: testUser.id,
          sessionId: session.id,
          lookId: look.id
        }
      })

      await prisma.conversion.create({
        data: {
          userId: testUser.id,
          affiliateClickId: affiliateClick.id,
          orderId: 'order-123',
          amount: 99.99,
          commission: 9.99,
          commissionRate: 0.1
        }
      })

      await prisma.userMetrics.create({
        data: {
          userId: testUser.id,
          totalSwipes: 50,
          totalLikes: 10,
          totalClicks: 5,
          totalConversions: 1,
          avgDecisionTime: 2.5
        }
      })

      // Mock GDPR cleanup service
      GDPRCleanupService.cleanupUserData.mockResolvedValue({
        deletedSessions: 1,
        deletedS3Objects: 1,
        errors: []
      })

      // Delete user data
      const result = await PrivacyService.deleteUserData(testUser.id)

      // Verify deletion result
      expect(result.success).toBe(true)
      expect(result.deletedData.sessions).toBe(1)
      expect(result.deletedData.likes).toBe(1)
      expect(result.deletedData.affiliateClicks).toBe(1)
      expect(result.deletedData.conversions).toBe(1)
      expect(result.deletedData.s3Objects).toBe(1)
      expect(result.errors).toHaveLength(0)

      // Verify user is deleted
      const deletedUser = await prisma.user.findUnique({
        where: { id: testUser.id }
      })
      expect(deletedUser).toBeNull()

      // Verify GDPR cleanup was called
      expect(GDPRCleanupService.cleanupUserData).toHaveBeenCalledWith(testUser.id)
    })

    it('should handle non-existent user', async () => {
      const result = await PrivacyService.deleteUserData('non-existent-id')

      expect(result.success).toBe(false)
      expect(result.errors).toContain('User not found')
    })

    it('should handle GDPR cleanup errors gracefully', async () => {
      // Mock GDPR cleanup service with errors
      GDPRCleanupService.cleanupUserData.mockResolvedValue({
        deletedSessions: 0,
        deletedS3Objects: 0,
        errors: ['S3 deletion failed']
      })

      const result = await PrivacyService.deleteUserData(testUser.id)

      expect(result.success).toBe(true) // Should still succeed for user deletion
      expect(result.errors).toContain('S3 deletion failed')
    })
  })

  describe('getUserPrivacyInfo', () => {
    it('should return privacy information for user', async () => {
      // Create test sessions
      await prisma.session.create({
        data: {
          uid: 'session-1',
          userId: testUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 days ago
        }
      })

      await prisma.session.create({
        data: {
          uid: 'session-2',
          userId: testUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      })

      const privacyInfo = await PrivacyService.getUserPrivacyInfo(testUser.id)

      expect(privacyInfo).toBeDefined()
      expect(privacyInfo!.dataRetentionDays).toBe(1)
      expect(privacyInfo!.totalSessions).toBe(2)
      expect(privacyInfo!.totalLikes).toBe(0)
      expect(privacyInfo!.totalClicks).toBe(0)
      expect(privacyInfo!.canRequestDeletion).toBe(true)
      expect(privacyInfo!.oldestData).toBeDefined()
    })

    it('should return null for non-existent user', async () => {
      const privacyInfo = await PrivacyService.getUserPrivacyInfo('non-existent-id')
      expect(privacyInfo).toBeNull()
    })

    it('should handle user with no sessions', async () => {
      const privacyInfo = await PrivacyService.getUserPrivacyInfo(testUser.id)

      expect(privacyInfo).toBeDefined()
      expect(privacyInfo!.totalSessions).toBe(0)
      expect(privacyInfo!.oldestData).toBeUndefined()
    })
  })
})