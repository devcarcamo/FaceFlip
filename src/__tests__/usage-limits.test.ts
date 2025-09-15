import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { 
  getUserUsageLimits, 
  getSessionUsageLimits, 
  incrementUserSwipeCount, 
  incrementSessionSwipeCount,
  FREE_DAILY_SWIPE_LIMIT,
  isUserPro
} from '@/lib/usage-limits'
import { db } from '@/lib/db'

// Mock the database
const mockFindUnique = jest.fn()
const mockUpdate = jest.fn()

jest.mock('@/lib/db', () => ({
  db: {
    user: {
      findUnique: mockFindUnique,
      update: mockUpdate,
    }
  }
}))

// Mock the KV store
const mockGet = jest.fn()
const mockSetex = jest.fn()

jest.mock('@/lib/kv', () => ({
  kvStore: {
    get: mockGet,
    setex: mockSetex,
  }
}))

describe('Usage Limits', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getUserUsageLimits', () => {
    it('should return unlimited swipes for Pro users', async () => {
      const proUser = {
        id: 'user1',
        isPro: true,
        proExpiresAt: new Date(Date.now() + 86400000), // Tomorrow
        dailySwipes: 5,
        lastSwipeDate: new Date()
      }

      mockFindUnique.mockResolvedValue(proUser as any)

      const limits = await getUserUsageLimits('user1')

      expect(limits.maxDailySwipes).toBe(-1)
      expect(limits.canSwipe).toBe(true)
      expect(limits.dailySwipes).toBe(5)
    })

    it('should return limited swipes for free users', async () => {
      const freeUser = {
        id: 'user1',
        isPro: false,
        proExpiresAt: null,
        dailySwipes: 10,
        lastSwipeDate: new Date()
      }

      mockFindUnique.mockResolvedValue(freeUser as any)

      const limits = await getUserUsageLimits('user1')

      expect(limits.maxDailySwipes).toBe(FREE_DAILY_SWIPE_LIMIT)
      expect(limits.canSwipe).toBe(true)
      expect(limits.dailySwipes).toBe(10)
    })

    it('should prevent swipes when limit is reached', async () => {
      const freeUser = {
        id: 'user1',
        isPro: false,
        proExpiresAt: null,
        dailySwipes: FREE_DAILY_SWIPE_LIMIT,
        lastSwipeDate: new Date()
      }

      mockFindUnique.mockResolvedValue(freeUser as any)

      const limits = await getUserUsageLimits('user1')

      expect(limits.canSwipe).toBe(false)
    })

    it('should reset counter for new day', async () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)

      const freeUser = {
        id: 'user1',
        isPro: false,
        proExpiresAt: null,
        dailySwipes: FREE_DAILY_SWIPE_LIMIT,
        lastSwipeDate: yesterday
      }

      mockFindUnique.mockResolvedValue(freeUser as any)

      const limits = await getUserUsageLimits('user1')

      expect(limits.dailySwipes).toBe(0)
      expect(limits.canSwipe).toBe(true)
    })
  })

  describe('incrementUserSwipeCount', () => {
    it('should increment swipe count', async () => {
      const user = {
        id: 'user1',
        isPro: false,
        proExpiresAt: null,
        dailySwipes: 5,
        lastSwipeDate: new Date()
      }

      mockFindUnique.mockResolvedValue(user as any)
      mockUpdate.mockResolvedValue({ ...user, dailySwipes: 6 } as any)

      const limits = await incrementUserSwipeCount('user1')

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'user1' },
        data: {
          dailySwipes: 6,
          lastSwipeDate: expect.any(Date)
        }
      })
    })

    it('should reset counter for new day', async () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)

      const user = {
        id: 'user1',
        isPro: false,
        proExpiresAt: null,
        dailySwipes: 15,
        lastSwipeDate: yesterday
      }

      mockFindUnique.mockResolvedValue(user as any)
      mockUpdate.mockResolvedValue({ ...user, dailySwipes: 1 } as any)

      await incrementUserSwipeCount('user1')

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'user1' },
        data: {
          dailySwipes: 1,
          lastSwipeDate: expect.any(Date)
        }
      })
    })
  })

  describe('isUserPro', () => {
    it('should return true for active Pro user', () => {
      const proUser = {
        isPro: true,
        proExpiresAt: new Date(Date.now() + 86400000) // Tomorrow
      }

      expect(isUserPro(proUser as any)).toBe(true)
    })

    it('should return false for expired Pro user', () => {
      const expiredProUser = {
        isPro: true,
        proExpiresAt: new Date(Date.now() - 86400000) // Yesterday
      }

      expect(isUserPro(expiredProUser as any)).toBe(false)
    })

    it('should return false for free user', () => {
      const freeUser = {
        isPro: false,
        proExpiresAt: null
      }

      expect(isUserPro(freeUser as any)).toBe(false)
    })
  })
})