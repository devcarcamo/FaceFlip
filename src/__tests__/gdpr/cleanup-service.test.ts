import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals'
import { PrismaClient } from '@prisma/client'
import { GDPRCleanupService } from '@/lib/gdpr-cleanup'

// Mock AWS S3
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn(),
  DeleteObjectsCommand: jest.fn()
}))

// Mock S3 client
const mockS3Send = jest.fn()
jest.mock('@/lib/s3', () => ({
  s3Client: {
    send: mockS3Send
  }
}))

const prisma = new PrismaClient()

describe('GDPRCleanupService', () => {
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

  describe('executeCleanup', () => {
    it('should clean up expired sessions with S3 keys', async () => {
      // Create test user
      const user = await prisma.user.create({
        data: {
          email: 'test@example.com'
        }
      })

      // Create expired session with S3 key
      const expiredDate = new Date()
      expiredDate.setHours(expiredDate.getHours() - 25) // 25 hours ago

      const expiredSession = await prisma.session.create({
        data: {
          uid: 'test-uid-1',
          userId: user.id,
          createdAt: expiredDate,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          s3Key: 'test-image-1.jpg'
        }
      })

      // Create recent session (should not be deleted)
      const recentSession = await prisma.session.create({
        data: {
          uid: 'test-uid-2',
          userId: user.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          s3Key: 'test-image-2.jpg'
        }
      })

      // Mock S3 delete response
      mockS3Send.mockResolvedValue({
        Deleted: [{ Key: 'test-image-1.jpg' }],
        Errors: []
      })

      // Execute cleanup
      const result = await GDPRCleanupService.executeCleanup({
        dryRun: false,
        maxAge: 24
      })

      // Verify results
      expect(result.deletedSessions).toBe(1)
      expect(result.deletedS3Objects).toBe(1)
      expect(result.errors).toHaveLength(0)

      // Verify S3 delete was called
      expect(mockS3Send).toHaveBeenCalledTimes(1)

      // Verify expired session was deleted
      const remainingSessions = await prisma.session.findMany()
      expect(remainingSessions).toHaveLength(1)
      expect(remainingSessions[0].id).toBe(recentSession.id)

      // Verify cleanup log was created
      const cleanupLogs = await prisma.cleanupLog.findMany()
      expect(cleanupLogs).toHaveLength(1)
      expect(cleanupLogs[0].count).toBe(1)
    })

    it('should handle dry run mode', async () => {
      // Create expired session
      const expiredDate = new Date()
      expiredDate.setHours(expiredDate.getHours() - 25)

      await prisma.session.create({
        data: {
          uid: 'test-uid',
          createdAt: expiredDate,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          s3Key: 'test-image.jpg'
        }
      })

      // Execute dry run
      const result = await GDPRCleanupService.executeCleanup({
        dryRun: true,
        maxAge: 24
      })

      // Verify results
      expect(result.deletedSessions).toBe(1)
      expect(result.deletedS3Objects).toBe(1)
      expect(result.errors).toHaveLength(0)

      // Verify S3 delete was NOT called
      expect(mockS3Send).not.toHaveBeenCalled()

      // Verify session was NOT deleted
      const sessions = await prisma.session.findMany()
      expect(sessions).toHaveLength(1)

      // Verify no cleanup log was created
      const cleanupLogs = await prisma.cleanupLog.findMany()
      expect(cleanupLogs).toHaveLength(0)
    })

    it('should handle S3 deletion errors gracefully', async () => {
      // Create expired session
      const expiredDate = new Date()
      expiredDate.setHours(expiredDate.getHours() - 25)

      await prisma.session.create({
        data: {
          uid: 'test-uid',
          createdAt: expiredDate,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          s3Key: 'test-image.jpg'
        }
      })

      // Mock S3 error
      mockS3Send.mockRejectedValue(new Error('S3 connection failed'))

      // Execute cleanup
      const result = await GDPRCleanupService.executeCleanup({
        dryRun: false,
        maxAge: 24
      })

      // Verify error was captured
      expect(result.errors.length).toBeGreaterThan(0)
      expect(result.errors[0]).toContain('Failed to delete S3 objects')
    })

    it('should return early when no expired sessions found', async () => {
      // Create only recent session
      await prisma.session.create({
        data: {
          uid: 'test-uid',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          s3Key: 'test-image.jpg'
        }
      })

      // Execute cleanup
      const result = await GDPRCleanupService.executeCleanup({
        maxAge: 24
      })

      // Verify no cleanup occurred
      expect(result.deletedSessions).toBe(0)
      expect(result.deletedS3Objects).toBe(0)
      expect(result.errors).toHaveLength(0)
      expect(mockS3Send).not.toHaveBeenCalled()
    })
  })

  describe('cleanupUserData', () => {
    it('should clean up specific user data', async () => {
      // Create test users
      const user1 = await prisma.user.create({
        data: { email: 'user1@example.com' }
      })
      const user2 = await prisma.user.create({
        data: { email: 'user2@example.com' }
      })

      // Create sessions for both users
      await prisma.session.create({
        data: {
          uid: 'user1-session',
          userId: user1.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          s3Key: 'user1-image.jpg'
        }
      })

      await prisma.session.create({
        data: {
          uid: 'user2-session',
          userId: user2.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          s3Key: 'user2-image.jpg'
        }
      })

      // Mock S3 delete response
      mockS3Send.mockResolvedValue({
        Deleted: [{ Key: 'user1-image.jpg' }],
        Errors: []
      })

      // Clean up user1 data
      const result = await GDPRCleanupService.cleanupUserData(user1.id)

      // Verify results
      expect(result.deletedSessions).toBe(1)
      expect(result.deletedS3Objects).toBe(1)
      expect(result.errors).toHaveLength(0)

      // Verify only user1's session was deleted
      const remainingSessions = await prisma.session.findMany()
      expect(remainingSessions).toHaveLength(1)
      expect(remainingSessions[0].userId).toBe(user2.id)
    })

    it('should handle user with no sessions', async () => {
      const user = await prisma.user.create({
        data: { email: 'test@example.com' }
      })

      const result = await GDPRCleanupService.cleanupUserData(user.id)

      expect(result.deletedSessions).toBe(0)
      expect(result.deletedS3Objects).toBe(0)
      expect(result.errors).toHaveLength(0)
      expect(mockS3Send).not.toHaveBeenCalled()
    })
  })

  describe('getCleanupStats', () => {
    it('should return cleanup statistics', async () => {
      // Create test cleanup logs
      const log1 = await prisma.cleanupLog.create({
        data: {
          s3Keys: JSON.stringify(['key1.jpg', 'key2.jpg']),
          count: 2,
          executedAt: new Date()
        }
      })

      const log2 = await prisma.cleanupLog.create({
        data: {
          s3Keys: JSON.stringify(['key3.jpg']),
          count: 1,
          executedAt: new Date(Date.now() - 24 * 60 * 60 * 1000) // 1 day ago
        }
      })

      const stats = await GDPRCleanupService.getCleanupStats(30)

      expect(stats.totalCleanups).toBe(2)
      expect(stats.totalSessionsDeleted).toBe(3)
      expect(stats.totalS3ObjectsDeleted).toBe(3)
      expect(stats.lastCleanup).toBeDefined()
    })

    it('should return zero stats when no cleanup logs exist', async () => {
      const stats = await GDPRCleanupService.getCleanupStats(30)

      expect(stats.totalCleanups).toBe(0)
      expect(stats.totalSessionsDeleted).toBe(0)
      expect(stats.totalS3ObjectsDeleted).toBe(0)
      expect(stats.lastCleanup).toBeUndefined()
    })
  })
})