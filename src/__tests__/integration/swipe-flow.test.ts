import { NextRequest } from 'next/server'
import { POST as swipeHandler } from '@/app/api/swipe/route'
import { POST as generateHandler } from '@/app/api/generate/route'
import { PrismaClient } from '@prisma/client'

// Mock Prisma
jest.mock('@prisma/client')
const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    update: jest.fn()
  },
  swipe: {
    create: jest.fn()
  },
  look: {
    findUnique: jest.fn(),
    create: jest.fn(),
    findMany: jest.fn()
  },
  userMetrics: {
    upsert: jest.fn()
  }
}

jest.mock('@/lib/prisma', () => ({
  prisma: mockPrisma
}))

// Mock auth
jest.mock('@/lib/auth', () => ({
  getUser: jest.fn(),
  getSessionId: jest.fn()
}))

const mockAuth = require('@/lib/auth')

// Mock n8n service
jest.mock('@/lib/n8n-service', () => ({
  generateLooks: jest.fn(),
  getFallbackLooks: jest.fn()
}))

const mockN8nService = require('@/lib/n8n-service')

// Mock metrics
jest.mock('@/lib/metrics', () => ({
  updateUserMetrics: jest.fn()
}))

const mockMetrics = require('@/lib/metrics')

describe('Swipe Flow Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Look Generation', () => {
    it('successfully generates looks via n8n', async () => {
      const mockLooks = [
        {
          id: 'look-1',
          imageUrl: 'https://example.com/look1.jpg',
          description: 'Casual outfit',
          affiliateUrl: 'https://partner.com/product1',
          price: 49.99
        },
        {
          id: 'look-2',
          imageUrl: 'https://example.com/look2.jpg',
          description: 'Formal outfit',
          affiliateUrl: 'https://partner.com/product2',
          price: 89.99
        }
      ]

      mockAuth.getSessionId.mockReturnValue('session-123')
      mockN8nService.generateLooks.mockResolvedValue(mockLooks)
      mockPrisma.look.create.mockImplementation((data) => 
        Promise.resolve({ id: `look-${Date.now()}`, ...data.data })
      )

      const formData = new FormData()
      formData.append('image', new Blob(['fake-image-data'], { type: 'image/jpeg' }))

      const request = new NextRequest('http://localhost/api/generate', {
        method: 'POST',
        body: formData
      })

      const response = await generateHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.looks).toHaveLength(2)
      expect(mockN8nService.generateLooks).toHaveBeenCalled()
      expect(mockPrisma.look.create).toHaveBeenCalledTimes(2)
    })

    it('falls back to predefined looks when n8n fails', async () => {
      const fallbackLooks = [
        {
          id: 'fallback-1',
          imageUrl: 'https://example.com/fallback1.jpg',
          description: 'Fallback outfit 1'
        }
      ]

      mockAuth.getSessionId.mockReturnValue('session-123')
      mockN8nService.generateLooks.mockRejectedValue(new Error('n8n service unavailable'))
      mockN8nService.getFallbackLooks.mockReturnValue(fallbackLooks)
      mockPrisma.look.create.mockImplementation((data) => 
        Promise.resolve({ id: `look-${Date.now()}`, ...data.data })
      )

      const formData = new FormData()
      formData.append('image', new Blob(['fake-image-data'], { type: 'image/jpeg' }))

      const request = new NextRequest('http://localhost/api/generate', {
        method: 'POST',
        body: formData
      })

      const response = await generateHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.looks).toHaveLength(1)
      expect(data.fallback).toBe(true)
      expect(mockN8nService.getFallbackLooks).toHaveBeenCalled()
    })
  })

  describe('Swipe Actions', () => {
    it('successfully records like swipe for authenticated user', async () => {
      const user = {
        id: 'user-1',
        isPro: true,
        dailySwipes: 5,
        lastSwipeDate: new Date()
      }

      mockAuth.getUser.mockResolvedValue(user)
      mockPrisma.look.findUnique.mockResolvedValue({
        id: 'look-1',
        imageUrl: 'https://example.com/look1.jpg'
      })
      mockPrisma.swipe.create.mockResolvedValue({
        id: 'swipe-1',
        userId: 'user-1',
        lookId: 'look-1',
        action: 'like'
      })
      mockPrisma.user.update.mockResolvedValue({
        ...user,
        dailySwipes: 6
      })
      mockMetrics.updateUserMetrics.mockResolvedValue({})

      const request = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1',
          action: 'like',
          decisionTime: 2500
        })
      })

      const response = await swipeHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(mockPrisma.swipe.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          lookId: 'look-1',
          action: 'like',
          decisionTime: 2500,
          sessionId: null
        }
      })
      expect(mockMetrics.updateUserMetrics).toHaveBeenCalled()
    })

    it('enforces daily swipe limits for free users', async () => {
      const user = {
        id: 'user-1',
        isPro: false,
        dailySwipes: 20,
        lastSwipeDate: new Date()
      }

      mockAuth.getUser.mockResolvedValue(user)

      const request = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1',
          action: 'like'
        })
      })

      const response = await swipeHandler(request)
      const data = await response.json()

      expect(response.status).toBe(429)
      expect(data.error).toBe('Daily swipe limit reached')
      expect(data.upgradeRequired).toBe(true)
    })

    it('allows unlimited swipes for Pro users', async () => {
      const user = {
        id: 'user-1',
        isPro: true,
        dailySwipes: 100,
        lastSwipeDate: new Date()
      }

      mockAuth.getUser.mockResolvedValue(user)
      mockPrisma.look.findUnique.mockResolvedValue({
        id: 'look-1',
        imageUrl: 'https://example.com/look1.jpg'
      })
      mockPrisma.swipe.create.mockResolvedValue({
        id: 'swipe-1',
        userId: 'user-1',
        lookId: 'look-1',
        action: 'like'
      })
      mockPrisma.user.update.mockResolvedValue({
        ...user,
        dailySwipes: 101
      })

      const request = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1',
          action: 'like'
        })
      })

      const response = await swipeHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
    })

    it('resets daily swipe count for new day', async () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)

      const user = {
        id: 'user-1',
        isPro: false,
        dailySwipes: 20,
        lastSwipeDate: yesterday
      }

      mockAuth.getUser.mockResolvedValue(user)
      mockPrisma.look.findUnique.mockResolvedValue({
        id: 'look-1',
        imageUrl: 'https://example.com/look1.jpg'
      })
      mockPrisma.swipe.create.mockResolvedValue({
        id: 'swipe-1',
        userId: 'user-1',
        lookId: 'look-1',
        action: 'like'
      })
      mockPrisma.user.update.mockResolvedValue({
        ...user,
        dailySwipes: 1,
        lastSwipeDate: new Date()
      })

      const request = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1',
          action: 'like'
        })
      })

      const response = await swipeHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      // Should reset daily swipes and allow the action
    })

    it('handles anonymous user swipes', async () => {
      mockAuth.getUser.mockResolvedValue(null)
      mockAuth.getSessionId.mockReturnValue('anonymous-session-123')
      mockPrisma.look.findUnique.mockResolvedValue({
        id: 'look-1',
        imageUrl: 'https://example.com/look1.jpg'
      })
      mockPrisma.swipe.create.mockResolvedValue({
        id: 'swipe-1',
        sessionId: 'anonymous-session-123',
        lookId: 'look-1',
        action: 'like'
      })

      const request = new NextRequest('http://localhost/api/swipe', {
        method: 'POST',
        body: JSON.stringify({
          lookId: 'look-1',
          action: 'like'
        })
      })

      const response = await swipeHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(mockPrisma.swipe.create).toHaveBeenCalledWith({
        data: {
          userId: null,
          sessionId: 'anonymous-session-123',
          lookId: 'look-1',
          action: 'like',
          decisionTime: undefined
        }
      })
    })
  })
})