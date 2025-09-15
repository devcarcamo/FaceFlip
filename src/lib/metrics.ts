import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export interface UserEngagementMetrics {
  totalSwipes: number
  totalLikes: number
  totalClicks: number
  totalConversions: number
  avgDecisionTime: number
  likeRate: number
  clickThroughRate: number
  conversionRate: number
  updatedAt: Date
}

export interface SwipeMetrics {
  sessionId: string
  userId?: string
  lookId: string
  action: 'like' | 'dislike'
  decisionTime: number // in milliseconds
  timestamp: Date
}

export interface BusinessMetrics {
  dailyActiveUsers: number
  monthlyActiveUsers: number
  totalUsers: number
  totalSwipes: number
  totalLikes: number
  totalClicks: number
  totalConversions: number
  overallLikeRate: number
  overallClickThroughRate: number
  overallConversionRate: number
  avgDecisionTime: number
  revenue: number
  avgRevenuePerUser: number
}

export class MetricsService {
  /**
   * Record a swipe action and update user metrics
   */
  static async recordSwipe(data: SwipeMetrics): Promise<void> {
    const { sessionId, userId, lookId, action, decisionTime, timestamp } = data

    try {
      // If user is logged in, update their metrics
      if (userId) {
        const currentMetrics = await prisma.userMetrics.findUnique({
          where: { userId }
        })

        // Calculate new average decision time
        const currentAvg = currentMetrics?.avgDecisionTime || 0
        const currentSwipes = currentMetrics?.totalSwipes || 0
        const newAvg = currentSwipes === 0 
          ? decisionTime 
          : ((currentAvg * currentSwipes) + decisionTime) / (currentSwipes + 1)

        await prisma.userMetrics.upsert({
          where: { userId },
          update: {
            totalSwipes: { increment: 1 },
            ...(action === 'like' && { totalLikes: { increment: 1 } }),
            avgDecisionTime: newAvg,
            updatedAt: new Date()
          },
          create: {
            userId,
            totalSwipes: 1,
            totalLikes: action === 'like' ? 1 : 0,
            totalClicks: 0,
            totalConversions: 0,
            avgDecisionTime: decisionTime
          }
        })
      }

      // Record the swipe action in likes table if it's a like
      if (action === 'like') {
        await prisma.like.upsert({
          where: {
            sessionId_lookId: {
              sessionId,
              lookId
            }
          },
          update: {
            createdAt: timestamp
          },
          create: {
            userId: userId || null,
            sessionId,
            lookId,
            createdAt: timestamp
          }
        })
      }

    } catch (error) {
      console.error('Error recording swipe metrics:', error)
      throw error
    }
  }

  /**
   * Get user engagement metrics
   */
  static async getUserMetrics(userId: string): Promise<UserEngagementMetrics | null> {
    try {
      const metrics = await prisma.userMetrics.findUnique({
        where: { userId }
      })

      if (!metrics) {
        return null
      }

      // Calculate rates
      const likeRate = metrics.totalSwipes > 0 
        ? (metrics.totalLikes / metrics.totalSwipes) * 100 
        : 0

      const clickThroughRate = metrics.totalLikes > 0 
        ? (metrics.totalClicks / metrics.totalLikes) * 100 
        : 0

      const conversionRate = metrics.totalClicks > 0 
        ? (metrics.totalConversions / metrics.totalClicks) * 100 
        : 0

      return {
        totalSwipes: metrics.totalSwipes,
        totalLikes: metrics.totalLikes,
        totalClicks: metrics.totalClicks,
        totalConversions: metrics.totalConversions,
        avgDecisionTime: metrics.avgDecisionTime,
        likeRate,
        clickThroughRate,
        conversionRate,
        updatedAt: metrics.updatedAt
      }
    } catch (error) {
      console.error('Error fetching user metrics:', error)
      throw error
    }
  }

  /**
   * Get business metrics for admin dashboard
   */
  static async getBusinessMetrics(
    startDate?: Date,
    endDate?: Date
  ): Promise<BusinessMetrics> {
    try {
      const dateFilter = {
        ...(startDate && { gte: startDate }),
        ...(endDate && { lte: endDate })
      }

      // Get user counts
      const totalUsers = await prisma.user.count()
      
      // Daily Active Users (users who swiped in the last 24 hours)
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
      const dailyActiveUsers = await prisma.user.count({
        where: {
          lastSwipeDate: {
            gte: dayAgo
          }
        }
      })

      // Monthly Active Users (users who swiped in the last 30 days)
      const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      const monthlyActiveUsers = await prisma.user.count({
        where: {
          lastSwipeDate: {
            gte: monthAgo
          }
        }
      })

      // Get aggregated metrics
      const metricsAgg = await prisma.userMetrics.aggregate({
        _sum: {
          totalSwipes: true,
          totalLikes: true,
          totalClicks: true,
          totalConversions: true
        },
        _avg: {
          avgDecisionTime: true
        }
      })

      // Get revenue from conversions
      const revenueData = await prisma.conversion.aggregate({
        where: {
          convertedAt: dateFilter
        },
        _sum: {
          amount: true
        }
      })

      const totalSwipes = metricsAgg._sum.totalSwipes || 0
      const totalLikes = metricsAgg._sum.totalLikes || 0
      const totalClicks = metricsAgg._sum.totalClicks || 0
      const totalConversions = metricsAgg._sum.totalConversions || 0
      const revenue = revenueData._sum.amount || 0

      // Calculate rates
      const overallLikeRate = totalSwipes > 0 ? (totalLikes / totalSwipes) * 100 : 0
      const overallClickThroughRate = totalLikes > 0 ? (totalClicks / totalLikes) * 100 : 0
      const overallConversionRate = totalClicks > 0 ? (totalConversions / totalClicks) * 100 : 0
      const avgRevenuePerUser = totalUsers > 0 ? revenue / totalUsers : 0

      return {
        dailyActiveUsers,
        monthlyActiveUsers,
        totalUsers,
        totalSwipes,
        totalLikes,
        totalClicks,
        totalConversions,
        overallLikeRate,
        overallClickThroughRate,
        overallConversionRate,
        avgDecisionTime: metricsAgg._avg.avgDecisionTime || 0,
        revenue,
        avgRevenuePerUser
      }
    } catch (error) {
      console.error('Error fetching business metrics:', error)
      throw error
    }
  }

  /**
   * Update user's last swipe date (for DAU/MAU calculation)
   */
  static async updateLastSwipeDate(userId: string): Promise<void> {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: { lastSwipeDate: new Date() }
      })
    } catch (error) {
      console.error('Error updating last swipe date:', error)
      throw error
    }
  }

  /**
   * Get top performing looks by engagement
   */
  static async getTopLooks(limit: number = 10): Promise<Array<{
    lookId: string
    description: string
    totalLikes: number
    totalClicks: number
    likeRate: number
    clickThroughRate: number
  }>> {
    try {
      const lookStats = await prisma.look.findMany({
        include: {
          likes: true,
          affiliateClicks: true,
          _count: {
            select: {
              likes: true,
              affiliateClicks: true
            }
          }
        },
        orderBy: {
          likes: {
            _count: 'desc'
          }
        },
        take: limit
      })

      return lookStats.map(look => {
        const totalLikes = look._count.likes
        const totalClicks = look._count.affiliateClicks
        
        // For like rate, we need to estimate total views
        // This is a simplified calculation - in a real app you'd track views separately
        const estimatedViews = Math.max(totalLikes * 2, 1) // Rough estimate
        const likeRate = (totalLikes / estimatedViews) * 100
        const clickThroughRate = totalLikes > 0 ? (totalClicks / totalLikes) * 100 : 0

        return {
          lookId: look.id,
          description: look.description,
          totalLikes,
          totalClicks,
          likeRate,
          clickThroughRate
        }
      })
    } catch (error) {
      console.error('Error fetching top looks:', error)
      throw error
    }
  }

  /**
   * Get user cohort analysis
   */
  static async getCohortAnalysis(): Promise<Array<{
    cohortMonth: string
    totalUsers: number
    activeUsers: number
    retentionRate: number
  }>> {
    try {
      // Get users grouped by signup month
      const cohorts = await prisma.$queryRaw<Array<{
        cohort_month: string
        total_users: number
        active_users: number
      }>>`
        SELECT 
          strftime('%Y-%m', u.createdAt) as cohort_month,
          COUNT(*) as total_users,
          COUNT(CASE WHEN u.lastSwipeDate >= datetime('now', '-30 days') THEN 1 END) as active_users
        FROM users u
        WHERE u.createdAt >= datetime('now', '-12 months')
        GROUP BY strftime('%Y-%m', u.createdAt)
        ORDER BY cohort_month DESC
      `

      return cohorts.map(cohort => ({
        cohortMonth: cohort.cohort_month,
        totalUsers: Number(cohort.total_users),
        activeUsers: Number(cohort.active_users),
        retentionRate: Number(cohort.total_users) > 0 
          ? (Number(cohort.active_users) / Number(cohort.total_users)) * 100 
          : 0
      }))
    } catch (error) {
      console.error('Error fetching cohort analysis:', error)
      throw error
    }
  }
}