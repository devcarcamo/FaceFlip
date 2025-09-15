import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export interface ConversionData {
  affiliateClickId: string
  orderId: string
  amount: number
  currency?: string
  commissionRate: number
  partnerName?: string
  customerEmail?: string
}

export interface ConversionMetrics {
  totalConversions: number
  totalRevenue: number
  totalCommissions: number
  conversionRate: number
  averageOrderValue: number
  topPartners: Array<{
    partnerName: string
    conversions: number
    revenue: number
    commissions: number
  }>
}

export class AffiliateService {
  /**
   * Record a new conversion
   */
  static async recordConversion(data: ConversionData) {
    const {
      affiliateClickId,
      orderId,
      amount,
      currency = 'EUR',
      commissionRate,
      partnerName,
      customerEmail
    } = data

    // Find the affiliate click
    const affiliateClick = await prisma.affiliateClick.findUnique({
      where: { id: affiliateClickId },
      include: { user: true }
    })

    if (!affiliateClick) {
      throw new Error('Affiliate click not found')
    }

    // Check for duplicate conversion
    const existingConversion = await prisma.conversion.findFirst({
      where: { affiliateClickId, orderId }
    })

    if (existingConversion) {
      throw new Error('Conversion already exists for this order')
    }

    // Calculate commission
    const commission = amount * commissionRate

    // Create conversion
    const conversion = await prisma.conversion.create({
      data: {
        userId: affiliateClick.userId,
        affiliateClickId,
        orderId,
        amount,
        currency,
        commission,
        commissionRate,
        partnerName,
        customerEmail
      }
    })

    // Update user metrics
    if (affiliateClick.userId) {
      await prisma.userMetrics.upsert({
        where: { userId: affiliateClick.userId },
        update: {
          totalConversions: { increment: 1 },
          updatedAt: new Date()
        },
        create: {
          userId: affiliateClick.userId,
          totalConversions: 1,
          totalSwipes: 0,
          totalLikes: 0,
          totalClicks: 0,
          avgDecisionTime: 0
        }
      })
    }

    return conversion
  }

  /**
   * Get conversion metrics for analytics
   */
  static async getConversionMetrics(
    startDate?: Date,
    endDate?: Date
  ): Promise<ConversionMetrics> {
    const whereClause = {
      convertedAt: {
        ...(startDate && { gte: startDate }),
        ...(endDate && { lte: endDate })
      }
    }

    // Get total conversions and revenue
    const conversions = await prisma.conversion.findMany({
      where: whereClause,
      include: {
        user: true
      }
    })

    const totalConversions = conversions.length
    const totalRevenue = conversions.reduce((sum, conv) => sum + conv.amount, 0)
    const totalCommissions = conversions.reduce((sum, conv) => sum + conv.commission, 0)
    const averageOrderValue = totalConversions > 0 ? totalRevenue / totalConversions : 0

    // Get total clicks for conversion rate calculation
    const totalClicks = await prisma.affiliateClick.count({
      where: {
        clickedAt: {
          ...(startDate && { gte: startDate }),
          ...(endDate && { lte: endDate })
        }
      }
    })

    const conversionRate = totalClicks > 0 ? (totalConversions / totalClicks) * 100 : 0

    // Get top partners
    const partnerStats = conversions.reduce((acc, conv) => {
      const partner = conv.partnerName || 'Unknown'
      if (!acc[partner]) {
        acc[partner] = {
          partnerName: partner,
          conversions: 0,
          revenue: 0,
          commissions: 0
        }
      }
      acc[partner].conversions += 1
      acc[partner].revenue += conv.amount
      acc[partner].commissions += conv.commission
      return acc
    }, {} as Record<string, any>)

    const topPartners = Object.values(partnerStats)
      .sort((a: any, b: any) => b.revenue - a.revenue)
      .slice(0, 10)

    return {
      totalConversions,
      totalRevenue,
      totalCommissions,
      conversionRate,
      averageOrderValue,
      topPartners
    }
  }

  /**
   * Get user conversion history
   */
  static async getUserConversions(userId: string) {
    return await prisma.conversion.findMany({
      where: { userId },
      include: {
        user: true
      },
      orderBy: { convertedAt: 'desc' }
    })
  }

  /**
   * Get conversion details by ID
   */
  static async getConversionById(conversionId: string) {
    return await prisma.conversion.findUnique({
      where: { id: conversionId },
      include: {
        user: true
      }
    })
  }

  /**
   * Calculate commission for a given amount and rate
   */
  static calculateCommission(amount: number, rate: number): number {
    return Math.round((amount * rate) * 100) / 100 // Round to 2 decimal places
  }

  /**
   * Validate conversion data
   */
  static validateConversionData(data: ConversionData): string[] {
    const errors: string[] = []

    if (!data.affiliateClickId) {
      errors.push('Affiliate click ID is required')
    }

    if (!data.orderId) {
      errors.push('Order ID is required')
    }

    if (!data.amount || data.amount <= 0) {
      errors.push('Amount must be greater than 0')
    }

    if (!data.commissionRate || data.commissionRate < 0 || data.commissionRate > 1) {
      errors.push('Commission rate must be between 0 and 1')
    }

    return errors
  }
}