import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'
import { PrismaClient } from '@prisma/client'
import { MetricsService } from '@/lib/metrics'

const prisma = new PrismaClient()

describe('MetricsService - Business Metrics', () => {
  beforeEach(async () => {
    // Clean up existing test data in correct order (respecting foreign keys)
    await prisma.conversion.deleteMany({})
    await prisma.userMetrics.deleteMany({})
    await prisma.like.deleteMany({})
    await prisma.affiliateClick.deleteMany({})
    await prisma.look.deleteMany({})
    await prisma.session.deleteMany({})
    await prisma.user.deleteMany({})
  })

  afterEach(async () => {
    // Clean up test data in correct order (respecting foreign keys)
    await prisma.conversion.deleteMany({})
    await prisma.userMetrics.deleteMany({})
    await prisma.like.deleteMany({})
    await prisma.affiliateClick.deleteMany({})
    await prisma.look.deleteMany({})
    await prisma.session.deleteMany({})
    await prisma.user.deleteMany({})
  })

  describe('getBusinessMetrics', () => {
    it('should return correct business metrics with sample data', async () => {
      // Create test users
      const user1 = await prisma.user.create({
        data: {
          email: 'user1@example.com',
          name: 'User 1',
          lastSwipeDate: new Date() // Recent swipe for DAU
        }
      })

      const user2 = await prisma.user.create({
        data: {
          email: 'user2@example.com',
          name: 'User 2',
          lastSwipeDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) // 2 days ago, not DAU but MAU
        }
      })

      const user3 = await prisma.user.create({
        data: {
          email: 'user3@example.com',
          name: 'User 3',
          lastSwipeDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000) // 40 days ago, not MAU
        }
      })

      // Create user metrics
      await prisma.userMetrics.createMany({
        data: [
          {
            userId: user1.id,
            totalSwipes: 20,
            totalLikes: 12,
            totalClicks: 6,
            totalConversions: 2,
            avgDecisionTime: 2000
          },
          {
            userId: user2.id,
            totalSwipes: 15,
            totalLikes: 8,
            totalClicks: 4,
            totalConversions: 1,
            avgDecisionTime: 2500
          },
          {
            userId: user3.id,
            totalSwipes: 10,
            totalLikes: 5,
            totalClicks: 2,
            totalConversions: 0,
            avgDecisionTime: 3000
          }
        ]
      })

      // Create conversions for revenue calculation
      await prisma.conversion.createMany({
        data: [
          {
            userId: user1.id,
            affiliateClickId: 'click1',
            orderId: 'order1',
            amount: 100,
            commission: 10,
            commissionRate: 0.1
          },
          {
            userId: user1.id,
            affiliateClickId: 'click2',
            orderId: 'order2',
            amount: 150,
            commission: 15,
            commissionRate: 0.1
          },
          {
            userId: user2.id,
            affiliateClickId: 'click3',
            orderId: 'order3',
            amount: 80,
            commission: 8,
            commissionRate: 0.1
          }
        ]
      })

      const metrics = await MetricsService.getBusinessMetrics()

      expect(metrics.totalUsers).toBe(3)
      expect(metrics.dailyActiveUsers).toBe(1) // Only user1 swiped in last 24h
      expect(metrics.monthlyActiveUsers).toBe(2) // user1 and user2 swiped in last 30 days
      expect(metrics.totalSwipes).toBe(45) // 20 + 15 + 10
      expect(metrics.totalLikes).toBe(25) // 12 + 8 + 5
      expect(metrics.totalClicks).toBe(12) // 6 + 4 + 2
      expect(metrics.totalConversions).toBe(3) // 2 + 1 + 0
      expect(metrics.overallLikeRate).toBeCloseTo(55.56, 1) // 25/45 * 100
      expect(metrics.overallClickThroughRate).toBe(48) // 12/25 * 100
      expect(metrics.overallConversionRate).toBe(25) // 3/12 * 100
      expect(metrics.avgDecisionTime).toBeCloseTo(2500, 0) // (2000 + 2500 + 3000) / 3
      expect(metrics.revenue).toBe(330) // 100 + 150 + 80
      expect(metrics.avgRevenuePerUser).toBe(110) // 330 / 3
    })

    it('should handle empty data correctly', async () => {
      const metrics = await MetricsService.getBusinessMetrics()

      expect(metrics.totalUsers).toBe(0)
      expect(metrics.dailyActiveUsers).toBe(0)
      expect(metrics.monthlyActiveUsers).toBe(0)
      expect(metrics.totalSwipes).toBe(0)
      expect(metrics.totalLikes).toBe(0)
      expect(metrics.totalClicks).toBe(0)
      expect(metrics.totalConversions).toBe(0)
      expect(metrics.overallLikeRate).toBe(0)
      expect(metrics.overallClickThroughRate).toBe(0)
      expect(metrics.overallConversionRate).toBe(0)
      expect(metrics.avgDecisionTime).toBe(0)
      expect(metrics.revenue).toBe(0)
      expect(metrics.avgRevenuePerUser).toBe(0)
    })

    it('should filter metrics by date range', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'user@example.com',
          name: 'User'
        }
      })

      // Create conversions with different dates
      const oldDate = new Date('2023-01-01')
      const recentDate = new Date('2024-01-01')

      await prisma.conversion.createMany({
        data: [
          {
            userId: user.id,
            affiliateClickId: 'click1',
            orderId: 'order1',
            amount: 100,
            commission: 10,
            commissionRate: 0.1,
            convertedAt: oldDate
          },
          {
            userId: user.id,
            affiliateClickId: 'click2',
            orderId: 'order2',
            amount: 200,
            commission: 20,
            commissionRate: 0.1,
            convertedAt: recentDate
          }
        ]
      })

      // Filter to only include recent conversions
      const startDate = new Date('2023-12-01')
      const metrics = await MetricsService.getBusinessMetrics(startDate)

      expect(metrics.revenue).toBe(200) // Only the recent conversion
    })
  })

  describe('getTopLooks', () => {
    it('should return top looks by engagement', async () => {
      // Create test session and looks
      const session = await prisma.session.create({
        data: {
          uid: 'test-session',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      })

      const look1 = await prisma.look.create({
        data: {
          sessionId: session.id,
          externalId: 'look1',
          description: 'Popular Look',
          keywords: 'trendy',
          imageUrl: 'https://example.com/1.jpg',
          affiliateUrl: 'https://example.com/affiliate1',
          commission: 0.1
        }
      })

      const look2 = await prisma.look.create({
        data: {
          sessionId: session.id,
          externalId: 'look2',
          description: 'Less Popular Look',
          keywords: 'casual',
          imageUrl: 'https://example.com/2.jpg',
          affiliateUrl: 'https://example.com/affiliate2',
          commission: 0.1
        }
      })

      // Create additional sessions for multiple likes (since sessionId+lookId must be unique)
      const session2 = await prisma.session.create({
        data: {
          uid: 'test-session-2',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      })

      const session3 = await prisma.session.create({
        data: {
          uid: 'test-session-3',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      })

      // Create likes (look1 more popular)
      await prisma.like.createMany({
        data: [
          { sessionId: session.id, lookId: look1.id },
          { sessionId: session2.id, lookId: look1.id },
          { sessionId: session3.id, lookId: look1.id },
          { sessionId: session.id, lookId: look2.id }
        ]
      })

      // Create affiliate clicks
      await prisma.affiliateClick.createMany({
        data: [
          { sessionId: session.id, lookId: look1.id },
          { sessionId: session2.id, lookId: look1.id },
          { sessionId: session.id, lookId: look2.id }
        ]
      })

      const topLooks = await MetricsService.getTopLooks(5)

      expect(topLooks).toHaveLength(2)
      expect(topLooks[0].lookId).toBe(look1.id)
      expect(topLooks[0].description).toBe('Popular Look')
      expect(topLooks[0].totalLikes).toBe(3)
      expect(topLooks[0].totalClicks).toBe(2)
      expect(topLooks[0].clickThroughRate).toBeCloseTo(66.67, 1) // 2/3 * 100

      expect(topLooks[1].lookId).toBe(look2.id)
      expect(topLooks[1].totalLikes).toBe(1)
      expect(topLooks[1].totalClicks).toBe(1)
      expect(topLooks[1].clickThroughRate).toBe(100) // 1/1 * 100
    })

    it('should respect the limit parameter', async () => {
      const session = await prisma.session.create({
        data: {
          uid: 'test-session',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      })

      // Create 5 looks
      for (let i = 1; i <= 5; i++) {
        await prisma.look.create({
          data: {
            sessionId: session.id,
            externalId: `look${i}`,
            description: `Look ${i}`,
            keywords: 'test',
            imageUrl: `https://example.com/${i}.jpg`,
            affiliateUrl: `https://example.com/affiliate${i}`,
            commission: 0.1
          }
        })
      }

      const topLooks = await MetricsService.getTopLooks(3)
      expect(topLooks).toHaveLength(3)
    })
  })
})