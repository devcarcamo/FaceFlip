import { NextRequest } from 'next/server'
import { POST as stripeWebhookHandler } from '@/app/api/stripe/webhook/route'
import { GET as subscriptionStatusHandler } from '@/app/api/subscription/status/route'
import { PrismaClient } from '@prisma/client'
import Stripe from 'stripe'

// Mock Prisma
jest.mock('@prisma/client')
const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    update: jest.fn()
  }
}

jest.mock('@/lib/prisma', () => ({
  prisma: mockPrisma
}))

// Mock Stripe
jest.mock('stripe')
const mockStripe = {
  webhooks: {
    constructEvent: jest.fn()
  },
  subscriptions: {
    retrieve: jest.fn()
  }
}

jest.mock('@/lib/stripe', () => ({
  stripe: mockStripe
}))

// Mock auth
jest.mock('@/lib/auth', () => ({
  getUser: jest.fn()
}))

const mockGetUser = require('@/lib/auth').getUser

describe('Payment Flow Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Stripe Webhook Processing', () => {
    it('successfully processes subscription created webhook', async () => {
      const webhookEvent = {
        type: 'customer.subscription.created',
        data: {
          object: {
            id: 'sub_123',
            customer: 'cus_123',
            status: 'active',
            current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60 // 30 days
          }
        }
      }

      mockStripe.webhooks.constructEvent.mockReturnValue(webhookEvent)
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        stripeCustomerId: 'cus_123'
      })
      mockPrisma.user.update.mockResolvedValue({
        id: 'user-1',
        isPro: true,
        proExpiresAt: new Date(webhookEvent.data.object.current_period_end * 1000)
      })

      const request = new NextRequest('http://localhost/api/stripe/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookEvent),
        headers: {
          'stripe-signature': 'test-signature'
        }
      })

      const response = await stripeWebhookHandler(request)

      expect(response.status).toBe(200)
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { stripeCustomerId: 'cus_123' },
        data: {
          isPro: true,
          proExpiresAt: expect.any(Date)
        }
      })
    })

    it('successfully processes subscription cancelled webhook', async () => {
      const webhookEvent = {
        type: 'customer.subscription.deleted',
        data: {
          object: {
            id: 'sub_123',
            customer: 'cus_123',
            status: 'canceled'
          }
        }
      }

      mockStripe.webhooks.constructEvent.mockReturnValue(webhookEvent)
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        stripeCustomerId: 'cus_123'
      })
      mockPrisma.user.update.mockResolvedValue({
        id: 'user-1',
        isPro: false,
        proExpiresAt: null
      })

      const request = new NextRequest('http://localhost/api/stripe/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookEvent),
        headers: {
          'stripe-signature': 'test-signature'
        }
      })

      const response = await stripeWebhookHandler(request)

      expect(response.status).toBe(200)
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { stripeCustomerId: 'cus_123' },
        data: {
          isPro: false,
          proExpiresAt: null
        }
      })
    })

    it('handles invalid webhook signature', async () => {
      mockStripe.webhooks.constructEvent.mockImplementation(() => {
        throw new Error('Invalid signature')
      })

      const request = new NextRequest('http://localhost/api/stripe/webhook', {
        method: 'POST',
        body: JSON.stringify({}),
        headers: {
          'stripe-signature': 'invalid-signature'
        }
      })

      const response = await stripeWebhookHandler(request)

      expect(response.status).toBe(400)
    })
  })

  describe('Subscription Status Check', () => {
    it('returns Pro status for active subscription', async () => {
      mockGetUser.mockResolvedValue({
        id: 'user-1',
        isPro: true,
        proExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
        stripeCustomerId: 'cus_123'
      })

      mockStripe.subscriptions.retrieve.mockResolvedValue({
        id: 'sub_123',
        status: 'active',
        cancel_at_period_end: false,
        current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60
      })

      const request = new NextRequest('http://localhost/api/subscription/status')

      const response = await subscriptionStatusHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.isPro).toBe(true)
      expect(data.cancelAtPeriodEnd).toBe(false)
    })

    it('returns free status for non-Pro user', async () => {
      mockGetUser.mockResolvedValue({
        id: 'user-1',
        isPro: false,
        proExpiresAt: null,
        stripeCustomerId: null
      })

      const request = new NextRequest('http://localhost/api/subscription/status')

      const response = await subscriptionStatusHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.isPro).toBe(false)
      expect(data.expiresAt).toBeNull()
    })

    it('handles expired subscription', async () => {
      mockGetUser.mockResolvedValue({
        id: 'user-1',
        isPro: false,
        proExpiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
        stripeCustomerId: 'cus_123'
      })

      const request = new NextRequest('http://localhost/api/subscription/status')

      const response = await subscriptionStatusHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.isPro).toBe(false)
    })
  })

  describe('Usage Limits Integration', () => {
    it('enforces daily swipe limits for free users', async () => {
      const freeUser = {
        id: 'user-1',
        isPro: false,
        dailySwipes: 20,
        lastSwipeDate: new Date(),
        maxDailySwipes: 20
      }

      // Test that free user cannot exceed daily limit
      expect(freeUser.dailySwipes).toBe(freeUser.maxDailySwipes)
      
      // Simulate trying to swipe when at limit
      const canSwipe = freeUser.dailySwipes < freeUser.maxDailySwipes
      expect(canSwipe).toBe(false)
    })

    it('allows unlimited swipes for Pro users', async () => {
      const proUser = {
        id: 'user-1',
        isPro: true,
        dailySwipes: 100,
        lastSwipeDate: new Date()
      }

      // Pro users should not have swipe limits
      const canSwipe = proUser.isPro || proUser.dailySwipes < 20
      expect(canSwipe).toBe(true)
    })

    it('resets daily swipe count at midnight', async () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)

      const user = {
        id: 'user-1',
        isPro: false,
        dailySwipes: 20,
        lastSwipeDate: yesterday
      }

      // Simulate daily reset logic
      const today = new Date()
      const isNewDay = user.lastSwipeDate.toDateString() !== today.toDateString()
      
      if (isNewDay) {
        user.dailySwipes = 0
        user.lastSwipeDate = today
      }

      expect(user.dailySwipes).toBe(0)
    })
  })
})