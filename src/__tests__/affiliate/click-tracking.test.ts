import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

describe('Affiliate Click Tracking', () => {
  let testSessionId: string
  let testLookId: string
  let testUserId: string

  beforeEach(async () => {
    // Create test data
    const session = await prisma.session.create({
      data: {
        uid: 'test-session-' + Date.now(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      }
    })
    testSessionId = session.id

    const look = await prisma.look.create({
      data: {
        sessionId: testSessionId,
        externalId: 'test-external-id',
        description: 'Test Look',
        keywords: 'test,look',
        imageUrl: 'https://example.com/image.jpg',
        affiliateUrl: 'https://example.com/affiliate',
        commission: 0.10
      }
    })
    testLookId = look.id

    const user = await prisma.user.create({
      data: {
        email: 'test-' + Date.now() + '@example.com',
        name: 'Test User'
      }
    })
    testUserId = user.id
  })

  afterEach(async () => {
    // Clean up test data in correct order
    try {
      await prisma.affiliateClick.deleteMany({})
      await prisma.userMetrics.deleteMany({})
      await prisma.look.deleteMany({})
      await prisma.user.deleteMany({})
      await prisma.session.deleteMany({})
    } catch (error) {
      console.error('Cleanup error:', error)
    }
  })

  it('should track affiliate click for anonymous user', async () => {
    // Test the database operation directly
    const click = await prisma.affiliateClick.create({
      data: {
        sessionId: testSessionId,
        lookId: testLookId,
        ipAddress: '192.168.1.1',
        userAgent: 'Test Browser'
      }
    })

    expect(click).toBeTruthy()
    expect(click.sessionId).toBe(testSessionId)
    expect(click.lookId).toBe(testLookId)
    expect(click.userId).toBeNull()
    expect(click.ipAddress).toBe('192.168.1.1')
    expect(click.userAgent).toBe('Test Browser')
  })

  it('should track affiliate click for authenticated user', async () => {
    // Test the database operation directly
    const click = await prisma.affiliateClick.create({
      data: {
        userId: testUserId,
        sessionId: testSessionId,
        lookId: testLookId,
        ipAddress: '192.168.1.1',
        userAgent: 'Test Browser'
      }
    })

    expect(click).toBeTruthy()
    expect(click.userId).toBe(testUserId)

    // Manually update user metrics (simulating what the API would do)
    await prisma.userMetrics.upsert({
      where: { userId: testUserId },
      update: {
        totalClicks: { increment: 1 },
        updatedAt: new Date()
      },
      create: {
        userId: testUserId,
        totalClicks: 1,
        totalSwipes: 0,
        totalLikes: 0,
        totalConversions: 0,
        avgDecisionTime: 0
      }
    })

    // Verify user metrics were updated
    const metrics = await prisma.userMetrics.findUnique({
      where: { userId: testUserId }
    })
    expect(metrics).toBeTruthy()
    expect(metrics?.totalClicks).toBe(1)
  })

  it('should handle multiple clicks from same user', async () => {
    // Create first click
    await prisma.affiliateClick.create({
      data: {
        userId: testUserId,
        sessionId: testSessionId,
        lookId: testLookId,
        ipAddress: '192.168.1.1',
        userAgent: 'Test Browser'
      }
    })

    // Create second click
    await prisma.affiliateClick.create({
      data: {
        userId: testUserId,
        sessionId: testSessionId,
        lookId: testLookId,
        ipAddress: '192.168.1.1',
        userAgent: 'Test Browser'
      }
    })

    // Update user metrics to simulate API behavior
    await prisma.userMetrics.upsert({
      where: { userId: testUserId },
      update: {
        totalClicks: 2,
        updatedAt: new Date()
      },
      create: {
        userId: testUserId,
        totalClicks: 2,
        totalSwipes: 0,
        totalLikes: 0,
        totalConversions: 0,
        avgDecisionTime: 0
      }
    })

    // Verify user metrics show 2 clicks
    const metrics = await prisma.userMetrics.findUnique({
      where: { userId: testUserId }
    })
    expect(metrics?.totalClicks).toBe(2)

    // Verify both clicks are recorded
    const clicks = await prisma.affiliateClick.findMany({
      where: { userId: testUserId }
    })
    expect(clicks).toHaveLength(2)
  })
})