import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'
import { PrismaClient } from '@prisma/client'
import { MetricsService } from '@/lib/metrics'

const prisma = new PrismaClient()

describe('MetricsService - User Metrics', () => {
  let testUserId: string
  let testSessionId: string
  let testLookId: string

  beforeEach(async () => {
    // Clean up existing test data in correct order (respecting foreign keys)
    await prisma.userMetrics.deleteMany({})
    await prisma.like.deleteMany({})
    await prisma.affiliateClick.deleteMany({})
    await prisma.look.deleteMany({})
    await prisma.session.deleteMany({})
    await prisma.user.deleteMany({})

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        name: 'Test User'
      }
    })
    testUserId = user.id

    // Create test session
    const session = await prisma.session.create({
      data: {
        uid: 'test-session-uid',
        userId: testUserId,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      }
    })
    testSessionId = session.id

    // Create test look
    const look = await prisma.look.create({
      data: {
        sessionId: testSessionId,
        externalId: 'test-look-1',
        description: 'Test Look',
        keywords: 'casual, trendy',
        imageUrl: 'https://example.com/image.jpg',
        affiliateUrl: 'https://example.com/affiliate',
        commission: 0.1
      }
    })
    testLookId = look.id
  })

  afterEach(async () => {
    // Clean up test data in correct order (respecting foreign keys)
    await prisma.userMetrics.deleteMany({})
    await prisma.like.deleteMany({})
    await prisma.affiliateClick.deleteMany({})
    await prisma.look.deleteMany({})
    await prisma.session.deleteMany({})
    await prisma.user.deleteMany({})
  })

  describe('recordSwipe', () => {
    it('should record a like swipe and update user metrics', async () => {
      await MetricsService.recordSwipe({
        sessionId: testSessionId,
        userId: testUserId,
        lookId: testLookId,
        action: 'like',
        decisionTime: 2500,
        timestamp: new Date()
      })

      // Check user metrics were created/updated
      const metrics = await prisma.userMetrics.findUnique({
        where: { userId: testUserId }
      })

      expect(metrics).toBeTruthy()
      expect(metrics?.totalSwipes).toBe(1)
      expect(metrics?.totalLikes).toBe(1)
      expect(metrics?.avgDecisionTime).toBe(2500)

      // Check like was recorded
      const like = await prisma.like.findFirst({
        where: { sessionId: testSessionId, lookId: testLookId }
      })

      expect(like).toBeTruthy()
      expect(like?.userId).toBe(testUserId)
    })

    it('should record a dislike swipe without creating a like record', async () => {
      await MetricsService.recordSwipe({
        sessionId: testSessionId,
        userId: testUserId,
        lookId: testLookId,
        action: 'dislike',
        decisionTime: 1200,
        timestamp: new Date()
      })

      // Check user metrics were created/updated
      const metrics = await prisma.userMetrics.findUnique({
        where: { userId: testUserId }
      })

      expect(metrics).toBeTruthy()
      expect(metrics?.totalSwipes).toBe(1)
      expect(metrics?.totalLikes).toBe(0)
      expect(metrics?.avgDecisionTime).toBe(1200)

      // Check no like was recorded
      const like = await prisma.like.findFirst({
        where: { sessionId: testSessionId, lookId: testLookId }
      })

      expect(like).toBeNull()
    })

    it('should calculate average decision time correctly across multiple swipes', async () => {
      // First swipe: 2000ms
      await MetricsService.recordSwipe({
        sessionId: testSessionId,
        userId: testUserId,
        lookId: testLookId,
        action: 'like',
        decisionTime: 2000,
        timestamp: new Date()
      })

      // Second swipe: 4000ms
      await MetricsService.recordSwipe({
        sessionId: testSessionId,
        userId: testUserId,
        lookId: testLookId,
        action: 'dislike',
        decisionTime: 4000,
        timestamp: new Date()
      })

      const metrics = await prisma.userMetrics.findUnique({
        where: { userId: testUserId }
      })

      expect(metrics?.totalSwipes).toBe(2)
      expect(metrics?.totalLikes).toBe(1)
      expect(metrics?.avgDecisionTime).toBe(3000) // (2000 + 4000) / 2
    })

    it('should work for anonymous users (no userId)', async () => {
      await MetricsService.recordSwipe({
        sessionId: testSessionId,
        lookId: testLookId,
        action: 'like',
        decisionTime: 1500,
        timestamp: new Date()
      })

      // Check like was recorded without userId
      const like = await prisma.like.findFirst({
        where: { sessionId: testSessionId, lookId: testLookId }
      })

      expect(like).toBeTruthy()
      expect(like?.userId).toBeNull()

      // Check no user metrics were created
      const metrics = await prisma.userMetrics.findMany()
      expect(metrics).toHaveLength(0)
    })
  })

  describe('getUserMetrics', () => {
    it('should return null for user with no metrics', async () => {
      const metrics = await MetricsService.getUserMetrics(testUserId)
      expect(metrics).toBeNull()
    })

    it('should return user metrics with calculated rates', async () => {
      // Create test metrics
      await prisma.userMetrics.create({
        data: {
          userId: testUserId,
          totalSwipes: 10,
          totalLikes: 6,
          totalClicks: 3,
          totalConversions: 1,
          avgDecisionTime: 2500
        }
      })

      const metrics = await MetricsService.getUserMetrics(testUserId)

      expect(metrics).toBeTruthy()
      expect(metrics?.totalSwipes).toBe(10)
      expect(metrics?.totalLikes).toBe(6)
      expect(metrics?.totalClicks).toBe(3)
      expect(metrics?.totalConversions).toBe(1)
      expect(metrics?.avgDecisionTime).toBe(2500)
      expect(metrics?.likeRate).toBe(60) // 6/10 * 100
      expect(metrics?.clickThroughRate).toBe(50) // 3/6 * 100
      expect(metrics?.conversionRate).toBeCloseTo(33.33, 2) // 1/3 * 100
    })

    it('should handle zero values correctly in rate calculations', async () => {
      await prisma.userMetrics.create({
        data: {
          userId: testUserId,
          totalSwipes: 0,
          totalLikes: 0,
          totalClicks: 0,
          totalConversions: 0,
          avgDecisionTime: 0
        }
      })

      const metrics = await MetricsService.getUserMetrics(testUserId)

      expect(metrics?.likeRate).toBe(0)
      expect(metrics?.clickThroughRate).toBe(0)
      expect(metrics?.conversionRate).toBe(0)
    })
  })

  describe('updateLastSwipeDate', () => {
    it('should update user last swipe date', async () => {
      const beforeUpdate = new Date()
      
      await MetricsService.updateLastSwipeDate(testUserId)

      const user = await prisma.user.findUnique({
        where: { id: testUserId }
      })

      expect(user?.lastSwipeDate).toBeTruthy()
      expect(user?.lastSwipeDate.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime())
    })
  })
})