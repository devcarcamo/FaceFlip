import { NextRequest } from 'next/server'
import { POST as stripeCheckoutHandler } from '@/app/api/stripe/route'
import { GET as subscriptionStatusHandler } from '@/app/api/subscription/status/route'
import { POST as subscriptionPortalHandler } from '@/app/api/subscription/portal/route'

// Mock dependencies
jest.mock('@/lib/auth')
jest.mock('@/lib/stripe')
jest.mock('@prisma/client')

const mockAuth = require('@/lib/auth')
const mockStripe = require('@/lib/stripe')

describe('Subscription API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('POST /api/stripe (Checkout)', () => {
    it('creates checkout session for authenticated user', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        stripeCustomerId: 'cus_123'
      })

      mockStripe.stripe.checkout.sessions.create.mockResolvedValue({
        id: 'cs_test123',
        url: 'https://checkout.stripe.com/pay/cs_test123'
      })

      const request = new NextRequest('http://localhost/api/stripe', {
        method: 'POST',
        body: JSON.stringify({
          priceId: 'price_test123'
        })
      })

      const response = await stripeCheckoutHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.url).toBe('https://checkout.stripe.com/pay/cs_test123')
      expect(mockStripe.stripe.checkout.sessions.create).toHaveBeenCalledWith({
        customer: 'cus_123',
        payment_method_types: ['card'],
        line_items: [{
          price: 'price_test123',
          quantity: 1
        }],
        mode: 'subscription',
        success_url: expect.stringContaining('/success'),
        cancel_url: expect.stringContaining('/cancel'),
        metadata: {
          userId: 'user-1'
        }
      })
    })

    it('creates customer if user does not have stripeCustomerId', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        stripeCustomerId: null
      })

      mockStripe.stripe.customers.create.mockResolvedValue({
        id: 'cus_new123'
      })

      mockStripe.stripe.checkout.sessions.create.mockResolvedValue({
        id: 'cs_test123',
        url: 'https://checkout.stripe.com/pay/cs_test123'
      })

      const request = new NextRequest('http://localhost/api/stripe', {
        method: 'POST',
        body: JSON.stringify({
          priceId: 'price_test123'
        })
      })

      const response = await stripeCheckoutHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockStripe.stripe.customers.create).toHaveBeenCalledWith({
        email: 'test@example.com',
        metadata: {
          userId: 'user-1'
        }
      })
    })

    it('requires authentication', async () => {
      mockAuth.getUser.mockResolvedValue(null)

      const request = new NextRequest('http://localhost/api/stripe', {
        method: 'POST',
        body: JSON.stringify({
          priceId: 'price_test123'
        })
      })

      const response = await stripeCheckoutHandler(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('validates priceId parameter', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com'
      })

      const request = new NextRequest('http://localhost/api/stripe', {
        method: 'POST',
        body: JSON.stringify({})
      })

      const response = await stripeCheckoutHandler(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Price ID is required')
    })

    it('handles Stripe errors gracefully', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        stripeCustomerId: 'cus_123'
      })

      mockStripe.stripe.checkout.sessions.create.mockRejectedValue(
        new Error('Stripe API error')
      )

      const request = new NextRequest('http://localhost/api/stripe', {
        method: 'POST',
        body: JSON.stringify({
          priceId: 'price_test123'
        })
      })

      const response = await stripeCheckoutHandler(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Failed to create checkout session')
    })
  })

  describe('GET /api/subscription/status', () => {
    it('returns Pro status for active subscription', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        isPro: true,
        proExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        stripeCustomerId: 'cus_123'
      })

      mockStripe.stripe.subscriptions.list.mockResolvedValue({
        data: [{
          id: 'sub_123',
          status: 'active',
          cancel_at_period_end: false,
          current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60
        }]
      })

      const request = new NextRequest('http://localhost/api/subscription/status')

      const response = await subscriptionStatusHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.isPro).toBe(true)
      expect(data.cancelAtPeriodEnd).toBe(false)
      expect(data.expiresAt).toBeTruthy()
    })

    it('returns free status for non-Pro user', async () => {
      mockAuth.getUser.mockResolvedValue({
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
      expect(data.cancelAtPeriodEnd).toBe(false)
    })

    it('handles cancelled subscription', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        isPro: true,
        proExpiresAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        stripeCustomerId: 'cus_123'
      })

      mockStripe.stripe.subscriptions.list.mockResolvedValue({
        data: [{
          id: 'sub_123',
          status: 'active',
          cancel_at_period_end: true,
          current_period_end: Math.floor(Date.now() / 1000) + 5 * 24 * 60 * 60
        }]
      })

      const request = new NextRequest('http://localhost/api/subscription/status')

      const response = await subscriptionStatusHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.isPro).toBe(true)
      expect(data.cancelAtPeriodEnd).toBe(true)
    })

    it('requires authentication', async () => {
      mockAuth.getUser.mockResolvedValue(null)

      const request = new NextRequest('http://localhost/api/subscription/status')

      const response = await subscriptionStatusHandler(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })
  })

  describe('POST /api/subscription/portal', () => {
    it('creates customer portal session', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        stripeCustomerId: 'cus_123'
      })

      mockStripe.stripe.billingPortal.sessions.create.mockResolvedValue({
        url: 'https://billing.stripe.com/session/portal_123'
      })

      const request = new NextRequest('http://localhost/api/subscription/portal', {
        method: 'POST'
      })

      const response = await subscriptionPortalHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.url).toBe('https://billing.stripe.com/session/portal_123')
      expect(mockStripe.stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
        customer: 'cus_123',
        return_url: expect.stringContaining('/account')
      })
    })

    it('requires user to have Stripe customer ID', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        stripeCustomerId: null
      })

      const request = new NextRequest('http://localhost/api/subscription/portal', {
        method: 'POST'
      })

      const response = await subscriptionPortalHandler(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('No subscription found')
    })

    it('requires authentication', async () => {
      mockAuth.getUser.mockResolvedValue(null)

      const request = new NextRequest('http://localhost/api/subscription/portal', {
        method: 'POST'
      })

      const response = await subscriptionPortalHandler(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('handles Stripe portal errors', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        stripeCustomerId: 'cus_123'
      })

      mockStripe.stripe.billingPortal.sessions.create.mockRejectedValue(
        new Error('Customer not found')
      )

      const request = new NextRequest('http://localhost/api/subscription/portal', {
        method: 'POST'
      })

      const response = await subscriptionPortalHandler(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Failed to create portal session')
    })
  })
})