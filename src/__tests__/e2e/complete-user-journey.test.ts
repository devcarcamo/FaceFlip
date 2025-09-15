/**
 * End-to-End Test Suite for Complete User Journey
 * 
 * This test suite simulates the complete user experience from
 * anonymous usage through registration, subscription, and usage.
 * 
 * Note: These are integration tests that simulate E2E behavior
 * without requiring a full browser environment.
 */

import { NextRequest } from 'next/server'

// Import all the API handlers we'll be testing
import { POST as generateHandler } from '@/app/api/generate/route'
import { POST as swipeHandler } from '@/app/api/swipe/route'
import { POST as registerHandler } from '@/app/api/auth/register/route'
import { POST as loginHandler } from '@/app/api/auth/login/route'
import { POST as migrateHandler } from '@/app/api/auth/migrate-session/route'
import { POST as stripeHandler } from '@/app/api/stripe/route'
import { POST as affiliateClickHandler } from '@/app/api/affiliate/click/route'
import { POST as collageHandler } from '@/app/api/collage/route'

// Mock all external dependencies
jest.mock('@prisma/client')
jest.mock('@/lib/prisma')
jest.mock('@/lib/n8n-service')
jest.mock('@/lib/auth')
jest.mock('@/lib/stripe')
jest.mock('bcryptjs')
jest.mock('jose')

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn()
  },
  session: {
    findMany: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn()
  },
  look: {
    findUnique: jest.fn(),
    create: jest.fn(),
    findMany: jest.fn()
  },
  swipe: {
    create: jest.fn(),
    updateMany: jest.fn(),
    findMany: jest.fn()
  },
  affiliateClick: {
    create: jest.fn()
  },
  userMetrics: {
    upsert: jest.fn()
  }
}

require('@/lib/prisma').prisma = mockPrisma

const mockN8nService = require('@/lib/n8n-service')
const mockAuth = require('@/lib/auth')
const mockStripe = require('@/lib/stripe')
const mockBcrypt = require('bcryptjs')
const mockJose = require('jose')

describe('Complete User Journey E2E', () => {
  let sessionId: string
  let userId: string
  let userEmail: string

  beforeEach(() => {
    jest.clearAllMocks()
    sessionId = 'test-session-' + Date.now()
    userId = 'user-' + Date.now()
    userEmail = `test${Date.now()}@example.com`

    // Setup default mocks
    mockAuth.getSessionId.mockReturnValue(sessionId)
    mockBcrypt.hash.mockResolvedValue('hashed-password')
    mockBcrypt.compare.mockResolvedValue(true)
    mockJose.SignJWT.mockImplementation(() => ({
      setProtectedHeader: jest.fn().mockReturnThis(),
      setIssuedAt: jest.fn().mockReturnThis(),
      setExpirationTime: jest.fn().mockReturnThis(),
      sign: jest.fn().mockResolvedValue('mock-jwt-token')
    }))
  })

  describe('Anonymous User Journey', () => {
    it('completes full anonymous user flow: generate → swipe → like → purchase attempt', async () => {
      // Step 1: Anonymous user generates looks
      const mockLooks = [
        {
          id: 'look-1',
          imageUrl: 'https://example.com/look1.jpg',
          description: 'Casual outfit',
          affiliateUrl: 'https://partner.com/product1',
          price: 49.99,
          brand: 'Test Brand'
        }
      ]

      mockAuth.getUser.mockResolvedValue(null)
      mockN8nService.generateLooks.mockResolvedValue(mockLooks)
      mockPrisma.look.create.mockResolvedValue(mockLooks[0])

      const formData = new FormData()
      formData.append('image', new Blob(['fake-image-data'], { type: 'image/jpeg' }))

      const generateRequest = new NextRequest('http://localhost/api/generate', {
        method: 'POST',
        body: formData
      })

      const generateResponse = await generateHandler(generateRequest)
      const generateData = await generateResponse.json()

      expect(generateResponse.status).toBe(200)
      expect(generateData.looks).toHaveLength(1)

      // Step 2: Anonymous user swipes and likes the look
      mockPrisma.look.findUnique.mockResolvedValue(mockLooks[0])
      mockPrisma.swipe.create.mockResolvedValue({
        id: 'swipe-1',
        sessionId,
        lookId: 'look-1',
        action: 'like'
      })

      const swipeRequest = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1',
          action: 'like',
          decisionTime: 2500
        })
      })

      const swipeResponse = await swipeHandler(swipeRequest)
      const swipeData = await swipeResponse.json()

      expect(swipeResponse.status).toBe(200)
      expect(swipeData.success).toBe(true)

      // Step 3: Anonymous user clicks purchase button
      mockPrisma.affiliateClick.create.mockResolvedValue({
        id: 'click-1',
        sessionId,
        lookId: 'look-1',
        clickedAt: new Date()
      })

      const affiliateRequest = new NextRequest('http://localhost/api/affiliate/click', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1'
        })
      })

      const affiliateResponse = await affiliateClickHandler(affiliateRequest)
      const affiliateData = await affiliateResponse.json()

      expect(affiliateResponse.status).toBe(200)
      expect(affiliateData.success).toBe(true)

      // Verify the complete anonymous flow
      expect(mockPrisma.look.create).toHaveBeenCalled()
      expect(mockPrisma.swipe.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          sessionId,
          lookId: 'look-1',
          action: 'like'
        })
      })
      expect(mockPrisma.affiliateClick.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          sessionId,
          lookId: 'look-1'
        })
      })
    })
  })

  describe('Registration and Migration Journey', () => {
    it('completes registration with session migration flow', async () => {
      // Setup: User has anonymous session data
      mockPrisma.session.findMany.mockResolvedValue([
        { id: 'session-1', sessionId, data: { someData: 'value' } }
      ])
      mockPrisma.swipe.findMany.mockResolvedValue([
        { id: 'swipe-1', sessionId, lookId: 'look-1', action: 'like' }
      ])

      // Step 1: User registers
      mockPrisma.user.findUnique.mockResolvedValue(null) // Email doesn't exist
      mockPrisma.user.create.mockResolvedValue({
        id: userId,
        email: userEmail,
        name: 'Test User',
        isPro: false,
        dailySwipes: 0,
        lastSwipeDate: new Date()
      })

      const registerRequest = new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: userEmail,
          password: 'password123',
          name: 'Test User'
        })
      })

      const registerResponse = await registerHandler(registerRequest)
      const registerData = await registerResponse.json()

      expect(registerResponse.status).toBe(201)
      expect(registerData.user.email).toBe(userEmail)

      // Step 2: Migrate anonymous session data
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 })
      mockPrisma.look.updateMany.mockResolvedValue({ count: 5 })
      mockPrisma.swipe.updateMany.mockResolvedValue({ count: 3 })

      const migrateRequest = new NextRequest('http://localhost/api/auth/migrate-session', {
        method: 'POST',
        body: JSON.stringify({
          sessionId,
          userId
        })
      })

      const migrateResponse = await migrateHandler(migrateRequest)
      const migrateData = await migrateResponse.json()

      expect(migrateResponse.status).toBe(200)
      expect(migrateData.success).toBe(true)

      // Verify migration occurred
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith({
        where: { sessionId },
        data: { userId }
      })
      expect(mockPrisma.swipe.updateMany).toHaveBeenCalledWith({
        where: { sessionId },
        data: { userId }
      })
    })
  })

  describe('Pro Subscription Journey', () => {
    it('completes subscription upgrade and Pro feature usage', async () => {
      // Setup: User is logged in
      const user = {
        id: userId,
        email: userEmail,
        isPro: false,
        dailySwipes: 0,
        stripeCustomerId: 'cus_test123'
      }

      mockAuth.getUser.mockResolvedValue(user)

      // Step 1: User hits daily limit (simulate 20 swipes)
      const userAtLimit = { ...user, dailySwipes: 20 }
      mockAuth.getUser.mockResolvedValue(userAtLimit)

      const limitedSwipeRequest = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1',
          action: 'like'
        })
      })

      const limitedSwipeResponse = await swipeHandler(limitedSwipeRequest)
      const limitedSwipeData = await limitedSwipeResponse.json()

      expect(limitedSwipeResponse.status).toBe(429)
      expect(limitedSwipeData.error).toBe('Daily swipe limit reached')

      // Step 2: User subscribes to Pro (simulate Stripe checkout)
      mockStripe.stripe.checkout.sessions.create.mockResolvedValue({
        id: 'cs_test123',
        url: 'https://checkout.stripe.com/pay/cs_test123'
      })

      const stripeRequest = new NextRequest('http://localhost/api/stripe', {
        method: 'POST',
        body: JSON.stringify({
          priceId: 'price_test123'
        })
      })

      const stripeResponse = await stripeHandler(stripeRequest)
      const stripeData = await stripeResponse.json()

      expect(stripeResponse.status).toBe(200)
      expect(stripeData.url).toContain('checkout.stripe.com')

      // Step 3: Simulate successful subscription (user becomes Pro)
      const proUser = {
        ...user,
        isPro: true,
        proExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        dailySwipes: 25 // More than free limit
      }

      mockAuth.getUser.mockResolvedValue(proUser)
      mockPrisma.look.findUnique.mockResolvedValue({
        id: 'look-1',
        imageUrl: 'https://example.com/look1.jpg'
      })
      mockPrisma.swipe.create.mockResolvedValue({
        id: 'swipe-pro-1',
        userId,
        lookId: 'look-1',
        action: 'like'
      })
      mockPrisma.user.update.mockResolvedValue({
        ...proUser,
        dailySwipes: 26
      })

      // Step 4: Pro user can swipe beyond daily limit
      const proSwipeRequest = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1',
          action: 'like'
        })
      })

      const proSwipeResponse = await swipeHandler(proSwipeRequest)
      const proSwipeData = await proSwipeResponse.json()

      expect(proSwipeResponse.status).toBe(200)
      expect(proSwipeData.success).toBe(true)

      // Step 5: Pro user creates premium collage
      mockPrisma.swipe.findMany.mockResolvedValue([
        { look: { id: 'look-1', imageUrl: 'https://example.com/look1.jpg' } },
        { look: { id: 'look-2', imageUrl: 'https://example.com/look2.jpg' } }
      ])

      const collageRequest = new NextRequest('http://localhost/api/collage', {
        method: 'POST',
        body: JSON.stringify({
          lookIds: ['look-1', 'look-2'],
          template: 'premium-grid',
          socialPlatform: 'instagram'
        })
      })

      // Mock successful collage generation
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(new Blob(['fake-image-data'], { type: 'image/png' }))
      })

      const collageResponse = await collageHandler(collageRequest)

      expect(collageResponse.status).toBe(200)
      // Pro user should get premium template without watermark
    })
  })

  describe('Complete Feature Integration', () => {
    it('tests all features working together in realistic scenario', async () => {
      // This test simulates a realistic user session using multiple features

      const user = {
        id: userId,
        email: userEmail,
        isPro: true,
        dailySwipes: 5,
        lastSwipeDate: new Date()
      }

      mockAuth.getUser.mockResolvedValue(user)

      // 1. Generate looks
      const mockLooks = [
        { id: 'look-1', imageUrl: 'https://example.com/look1.jpg', affiliateUrl: 'https://partner.com/1' },
        { id: 'look-2', imageUrl: 'https://example.com/look2.jpg', affiliateUrl: 'https://partner.com/2' },
        { id: 'look-3', imageUrl: 'https://example.com/look3.jpg', affiliateUrl: 'https://partner.com/3' }
      ]

      mockN8nService.generateLooks.mockResolvedValue(mockLooks)
      mockPrisma.look.create.mockImplementation((data) => 
        Promise.resolve({ id: data.data.id || 'generated-id', ...data.data })
      )

      // 2. Swipe through looks (like 2, dislike 1)
      const swipeActions = [
        { lookId: 'look-1', action: 'like' },
        { lookId: 'look-2', action: 'dislike' },
        { lookId: 'look-3', action: 'like' }
      ]

      mockPrisma.look.findUnique.mockImplementation(({ where }) => 
        Promise.resolve(mockLooks.find(look => look.id === where.id))
      )
      mockPrisma.swipe.create.mockImplementation((data) => 
        Promise.resolve({ id: 'swipe-' + Date.now(), ...data.data })
      )
      mockPrisma.user.update.mockImplementation(({ data }) => 
        Promise.resolve({ ...user, ...data })
      )

      for (const swipeAction of swipeActions) {
        const swipeRequest = new NextRequest('http://localhost/api/swipe', {
          method: 'POST',
          body: JSON.stringify(swipeAction)
        })

        const swipeResponse = await swipeHandler(swipeRequest)
        expect(swipeResponse.status).toBe(200)
      }

      // 3. Click affiliate links for liked looks
      mockPrisma.affiliateClick.create.mockResolvedValue({
        id: 'click-1',
        userId,
        lookId: 'look-1'
      })

      const affiliateRequest = new NextRequest('http://localhost/api/affiliate/click', {
        method: 'POST',
        body: JSON.stringify({ lookId: 'look-1' })
      })

      const affiliateResponse = await affiliateClickHandler(affiliateRequest)
      expect(affiliateResponse.status).toBe(200)

      // 4. Create collage with liked looks
      mockPrisma.swipe.findMany.mockResolvedValue([
        { look: mockLooks[0] },
        { look: mockLooks[2] }
      ])

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(new Blob(['collage-data'], { type: 'image/png' }))
      })

      const collageRequest = new NextRequest('http://localhost/api/collage', {
        method: 'POST',
        body: JSON.stringify({
          lookIds: ['look-1', 'look-3'],
          template: 'grid',
          socialPlatform: 'instagram'
        })
      })

      const collageResponse = await collageHandler(collageRequest)
      expect(collageResponse.status).toBe(200)

      // Verify all interactions were recorded
      expect(mockPrisma.swipe.create).toHaveBeenCalledTimes(3)
      expect(mockPrisma.affiliateClick.create).toHaveBeenCalledTimes(1)
      expect(mockPrisma.user.update).toHaveBeenCalled()
    })
  })

  describe('Error Handling and Edge Cases', () => {
    it('handles service failures gracefully throughout user journey', async () => {
      // Test n8n failure with fallback
      mockAuth.getUser.mockResolvedValue(null)
      mockAuth.getSessionId.mockReturnValue(sessionId)
      mockN8nService.generateLooks.mockRejectedValue(new Error('n8n unavailable'))
      mockN8nService.getFallbackLooks.mockReturnValue([
        { id: 'fallback-1', imageUrl: 'https://example.com/fallback.jpg' }
      ])
      mockPrisma.look.create.mockResolvedValue({
        id: 'fallback-1',
        imageUrl: 'https://example.com/fallback.jpg'
      })

      const formData = new FormData()
      formData.append('image', new Blob(['fake-image-data'], { type: 'image/jpeg' }))

      const generateRequest = new NextRequest('http://localhost/api/generate', {
        method: 'POST',
        body: formData
      })

      const generateResponse = await generateHandler(generateRequest)
      const generateData = await generateResponse.json()

      expect(generateResponse.status).toBe(200)
      expect(generateData.fallback).toBe(true)
      expect(generateData.looks).toHaveLength(1)

      // Test affiliate tracking failure (should not block user)
      mockPrisma.affiliateClick.create.mockRejectedValue(new Error('Database error'))

      const affiliateRequest = new NextRequest('http://localhost/api/affiliate/click', {
        method: 'POST',
        body: JSON.stringify({ lookId: 'fallback-1' })
      })

      const affiliateResponse = await affiliateClickHandler(affiliateRequest)
      
      // Should handle error gracefully
      expect(affiliateResponse.status).toBe(500)
      
      // But user can still continue with other actions
      mockPrisma.look.findUnique.mockResolvedValue({
        id: 'fallback-1',
        imageUrl: 'https://example.com/fallback.jpg'
      })
      mockPrisma.swipe.create.mockResolvedValue({
        id: 'swipe-1',
        sessionId,
        lookId: 'fallback-1',
        action: 'like'
      })

      const swipeRequest = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'fallback-1',
          action: 'like'
        })
      })

      const swipeResponse = await swipeHandler(swipeRequest)
      expect(swipeResponse.status).toBe(200)
    })
  })
})