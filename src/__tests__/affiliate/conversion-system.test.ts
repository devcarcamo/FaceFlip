import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'
import { PrismaClient } from '@prisma/client'
import { AffiliateService } from '@/lib/affiliate'

const prisma = new PrismaClient()

describe('Affiliate Conversion System', () => {
  let testSessionId: string
  let testLookId: string
  let testUserId: string
  let testAffiliateClickId: string

  beforeEach(async () => {
    // Create test data
    const session = await prisma.session.create({
      data: {
        uid: 'test-session-' + Date.now(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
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

    const affiliateClick = await prisma.affiliateClick.create({
      data: {
        userId: testUserId,
        sessionId: testSessionId,
        lookId: testLookId,
        ipAddress: '192.168.1.1',
        userAgent: 'Test Browser'
      }
    })
    testAffiliateClickId = affiliateClick.id
  })

  afterEach(async () => {
    // Clean up test data in correct order (foreign key constraints)
    try {
      await prisma.conversion.deleteMany({})
      await prisma.affiliateClick.deleteMany({})
      await prisma.userMetrics.deleteMany({})
      await prisma.look.deleteMany({})
      await prisma.user.deleteMany({})
      await prisma.session.deleteMany({})
    } catch (error) {
      console.error('Cleanup error:', error)
    }
  })

  describe('AffiliateService.recordConversion', () => {
    it('should record a conversion successfully', async () => {
      const conversionData = {
        affiliateClickId: testAffiliateClickId,
        orderId: 'ORDER-123',
        amount: 99.99,
        currency: 'EUR',
        commissionRate: 0.10,
        partnerName: 'Test Partner',
        customerEmail: 'customer@example.com'
      }

      const conversion = await AffiliateService.recordConversion(conversionData)

      expect(conversion).toBeTruthy()
      expect(conversion.orderId).toBe('ORDER-123')
      expect(conversion.amount).toBe(99.99)
      expect(conversion.commission).toBe(9.999)
      expect(conversion.commissionRate).toBe(0.10)
      expect(conversion.partnerName).toBe('Test Partner')
      expect(conversion.userId).toBe(testUserId)

      // Verify user metrics were updated
      const metrics = await prisma.userMetrics.findUnique({
        where: { userId: testUserId }
      })
      expect(metrics?.totalConversions).toBe(1)
    })

    it('should prevent duplicate conversions', async () => {
      const conversionData = {
        affiliateClickId: testAffiliateClickId,
        orderId: 'ORDER-123',
        amount: 99.99,
        commissionRate: 0.10
      }

      // First conversion should succeed
      await AffiliateService.recordConversion(conversionData)

      // Second conversion with same order ID should fail
      await expect(
        AffiliateService.recordConversion(conversionData)
      ).rejects.toThrow('Conversion already exists for this order')
    })

    it('should throw error for non-existent affiliate click', async () => {
      const conversionData = {
        affiliateClickId: 'non-existent-click-id',
        orderId: 'ORDER-123',
        amount: 99.99,
        commissionRate: 0.10
      }

      await expect(
        AffiliateService.recordConversion(conversionData)
      ).rejects.toThrow('Affiliate click not found')
    })
  })

  describe('AffiliateService.validateConversionData', () => {
    it('should validate required fields', () => {
      const invalidData = {
        affiliateClickId: '',
        orderId: '',
        amount: 0,
        commissionRate: -1
      }

      const errors = AffiliateService.validateConversionData(invalidData)
      expect(errors).toContain('Affiliate click ID is required')
      expect(errors).toContain('Order ID is required')
      expect(errors).toContain('Amount must be greater than 0')
      expect(errors).toContain('Commission rate must be between 0 and 1')
    })

    it('should pass validation for valid data', () => {
      const validData = {
        affiliateClickId: 'valid-click-id',
        orderId: 'ORDER-123',
        amount: 99.99,
        commissionRate: 0.10
      }

      const errors = AffiliateService.validateConversionData(validData)
      expect(errors).toHaveLength(0)
    })
  })

  describe('AffiliateService.calculateCommission', () => {
    it('should calculate commission correctly', () => {
      expect(AffiliateService.calculateCommission(100, 0.10)).toBe(10)
      expect(AffiliateService.calculateCommission(99.99, 0.08)).toBe(8)
      expect(AffiliateService.calculateCommission(50.50, 0.15)).toBe(7.57) // Corrected expected value
    })
  })

  describe('AffiliateService.getConversionMetrics', () => {
    beforeEach(async () => {
      // Create test conversions
      await AffiliateService.recordConversion({
        affiliateClickId: testAffiliateClickId,
        orderId: 'ORDER-1',
        amount: 100,
        commissionRate: 0.10,
        partnerName: 'Partner A'
      })

      // Create another affiliate click for second conversion
      const secondClick = await prisma.affiliateClick.create({
        data: {
          userId: testUserId,
          sessionId: testSessionId,
          lookId: testLookId,
          ipAddress: '192.168.1.2',
          userAgent: 'Test Browser'
        }
      })

      await AffiliateService.recordConversion({
        affiliateClickId: secondClick.id,
        orderId: 'ORDER-2',
        amount: 200,
        commissionRate: 0.08,
        partnerName: 'Partner B'
      })
    })

    it('should calculate conversion metrics correctly', async () => {
      const metrics = await AffiliateService.getConversionMetrics()

      expect(metrics.totalConversions).toBeGreaterThanOrEqual(2)
      expect(metrics.totalRevenue).toBeGreaterThanOrEqual(300)
      expect(metrics.totalCommissions).toBeGreaterThanOrEqual(26) // 10 + 16
      expect(metrics.averageOrderValue).toBeGreaterThan(0)
      expect(metrics.topPartners.length).toBeGreaterThanOrEqual(2)
      
      // Find Partner B in the results
      const partnerB = metrics.topPartners.find(p => p.partnerName === 'Partner B')
      expect(partnerB).toBeTruthy()
      expect(partnerB?.revenue).toBe(200)
    })
  })

  describe('Service Integration', () => {
    it('should handle complete affiliate flow', async () => {
      // Record a conversion using the service
      const conversionData = {
        affiliateClickId: testAffiliateClickId,
        orderId: 'INTEGRATION-TEST-123',
        amount: 150.00,
        currency: 'EUR',
        commissionRate: 0.12,
        partnerName: 'Integration Partner',
        customerEmail: 'integration@example.com'
      }

      const conversion = await AffiliateService.recordConversion(conversionData)
      
      expect(conversion).toBeTruthy()
      expect(conversion.commission).toBe(18) // 150 * 0.12
      expect(conversion.partnerName).toBe('Integration Partner')

      // Verify metrics are updated
      const metrics = await AffiliateService.getConversionMetrics()
      expect(metrics.totalConversions).toBeGreaterThan(0)
      expect(metrics.totalRevenue).toBeGreaterThan(0)
    })
  })
})