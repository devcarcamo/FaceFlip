// Tests for look caching service
import { LookCacheService, type CachedLook } from '@/lib/look-cache'

// Mock the KV store
jest.mock('@/lib/kv', () => ({
  kvStore: {
    get: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
    exists: jest.fn()
  }
}))

import { kvStore } from '@/lib/kv'

describe('LookCacheService', () => {
  const mockLooks: CachedLook[] = [
    {
      id: 'test-1',
      desc: 'Test look 1',
      keywords: 'test,casual',
      commission: 0.1,
      imageUrl: 'https://example.com/image1.jpg',
      affiliateUrl: 'https://example.com/affiliate1'
    },
    {
      id: 'test-2',
      desc: 'Test look 2',
      keywords: 'test,formal',
      commission: 0.12,
      imageUrl: 'https://example.com/image2.jpg',
      affiliateUrl: 'https://example.com/affiliate2'
    }
  ]

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getCachedLooks', () => {
    it('should return null when no cache exists', async () => {
      ;(kvStore.get as jest.Mock).mockResolvedValueOnce(null)

      const result = await LookCacheService.getCachedLooks({
        sex: 'unspecified',
        season: 'current'
      })

      expect(result).toBeNull()
      expect(kvStore.get).toHaveBeenCalledWith(expect.stringContaining('look_cache:'))
    })

    it('should return cached looks when valid cache exists', async () => {
      const cacheEntry = {
        looks: mockLooks,
        timestamp: Date.now(),
        sex: 'unspecified',
        season: 'current',
        expiresAt: Date.now() + 3600000 // 1 hour from now
      }

      ;(kvStore.get as jest.Mock).mockResolvedValueOnce(JSON.stringify(cacheEntry))

      const result = await LookCacheService.getCachedLooks({
        sex: 'unspecified',
        season: 'current'
      })

      expect(result).toEqual(mockLooks)
      expect(result).toHaveLength(2)
    })

    it('should return null and clean up expired cache', async () => {
      const expiredCacheEntry = {
        looks: mockLooks,
        timestamp: Date.now() - 7200000, // 2 hours ago
        sex: 'unspecified',
        season: 'current',
        expiresAt: Date.now() - 3600000 // 1 hour ago (expired)
      }

      ;(kvStore.get as jest.Mock).mockResolvedValueOnce(JSON.stringify(expiredCacheEntry))
      ;(kvStore.del as jest.Mock).mockResolvedValueOnce(1)

      const result = await LookCacheService.getCachedLooks({
        sex: 'unspecified',
        season: 'current'
      })

      expect(result).toBeNull()
      expect(kvStore.del).toHaveBeenCalledWith(expect.stringContaining('look_cache:'))
    })

    it('should filter out invalid cached looks', async () => {
      const invalidLooks = [
        ...mockLooks,
        {
          id: 'invalid-1',
          desc: '', // Invalid: empty description
          keywords: 'test',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        },
        {
          id: 'invalid-2',
          desc: 'Valid description',
          keywords: 'test',
          commission: -0.1, // Invalid: negative commission
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }
      ]

      const cacheEntry = {
        looks: invalidLooks,
        timestamp: Date.now(),
        sex: 'unspecified',
        season: 'current',
        expiresAt: Date.now() + 3600000
      }

      ;(kvStore.get as jest.Mock).mockResolvedValueOnce(JSON.stringify(cacheEntry))

      const result = await LookCacheService.getCachedLooks({
        sex: 'unspecified',
        season: 'current'
      })

      expect(result).toHaveLength(2) // Only valid looks
      expect(result).toEqual(mockLooks)
    })

    it('should handle JSON parsing errors gracefully', async () => {
      ;(kvStore.get as jest.Mock).mockResolvedValueOnce('invalid json')

      const result = await LookCacheService.getCachedLooks({
        sex: 'unspecified',
        season: 'current'
      })

      expect(result).toBeNull()
    })
  })

  describe('cacheLooks', () => {
    it('should successfully cache valid looks', async () => {
      ;(kvStore.setex as jest.Mock).mockResolvedValueOnce('OK')

      const result = await LookCacheService.cacheLooks(mockLooks, {
        sex: 'unspecified',
        season: 'current',
        ttl: 3600
      })

      expect(result).toBe(true)
      expect(kvStore.setex).toHaveBeenCalledWith(
        expect.stringContaining('look_cache:'),
        3600,
        expect.stringContaining('"looks"')
      )
    })

    it('should filter invalid looks before caching', async () => {
      const mixedLooks = [
        ...mockLooks,
        {
          id: '',
          desc: 'Invalid look',
          keywords: 'test',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }
      ]

      ;(kvStore.setex as jest.Mock).mockResolvedValueOnce('OK')

      const result = await LookCacheService.cacheLooks(mixedLooks, {
        sex: 'unspecified',
        season: 'current'
      })

      expect(result).toBe(true)
      
      // Verify that only valid looks were cached
      const cachedData = JSON.parse((kvStore.setex as jest.Mock).mock.calls[0][2])
      expect(cachedData.looks).toHaveLength(2) // Only valid looks
    })

    it('should return false when no valid looks to cache', async () => {
      const invalidLooks = [
        {
          id: '',
          desc: '',
          keywords: '',
          commission: -1,
          imageUrl: 'invalid-url',
          affiliateUrl: 'invalid-url'
        }
      ]

      const result = await LookCacheService.cacheLooks(invalidLooks)

      expect(result).toBe(false)
      expect(kvStore.setex).not.toHaveBeenCalled()
    })

    it('should handle caching errors gracefully', async () => {
      ;(kvStore.setex as jest.Mock).mockRejectedValueOnce(new Error('Cache error'))

      const result = await LookCacheService.cacheLooks(mockLooks)

      expect(result).toBe(false)
    })
  })

  describe('clearCache', () => {
    it('should clear specific cache entry', async () => {
      ;(kvStore.del as jest.Mock).mockResolvedValueOnce(1)

      const result = await LookCacheService.clearCache({
        sex: 'female',
        season: 'spring'
      })

      expect(result).toBe(true)
      expect(kvStore.del).toHaveBeenCalledWith(expect.stringContaining('look_cache:'))
    })

    it('should return false when cache entry does not exist', async () => {
      ;(kvStore.del as jest.Mock).mockResolvedValueOnce(0)

      const result = await LookCacheService.clearCache({
        sex: 'nonexistent',
        season: 'nonexistent'
      })

      expect(result).toBe(false)
    })

    it('should handle deletion errors gracefully', async () => {
      ;(kvStore.del as jest.Mock).mockRejectedValueOnce(new Error('Delete error'))

      const result = await LookCacheService.clearCache()

      expect(result).toBe(false)
    })
  })

  describe('clearAllCaches', () => {
    it('should clear multiple cache entries', async () => {
      ;(kvStore.del as jest.Mock).mockResolvedValue(1)

      const result = await LookCacheService.clearAllCaches()

      expect(result).toBeGreaterThan(0)
      expect(kvStore.del).toHaveBeenCalledTimes(15) // 15 common combinations
    })
  })

  describe('getCacheStats', () => {
    it('should return cache statistics', async () => {
      ;(kvStore.exists as jest.Mock).mockResolvedValue(1)
      ;(kvStore.get as jest.Mock).mockResolvedValue(JSON.stringify({
        looks: mockLooks,
        timestamp: Date.now(),
        sex: 'unspecified',
        season: 'current',
        expiresAt: Date.now() + 3600000
      }))

      const stats = await LookCacheService.getCacheStats()

      expect(stats).toHaveProperty('totalEntries')
      expect(stats).toHaveProperty('estimatedSize')
      expect(stats.totalEntries).toBeGreaterThanOrEqual(0)
      expect(stats.estimatedSize).toBeGreaterThanOrEqual(0)
    })

    it('should handle stats errors gracefully', async () => {
      ;(kvStore.exists as jest.Mock).mockRejectedValueOnce(new Error('Stats error'))

      const stats = await LookCacheService.getCacheStats()

      expect(stats.totalEntries).toBe(0)
      expect(stats.estimatedSize).toBe(0)
    })
  })

  describe('Cache Key Generation', () => {
    it('should generate consistent cache keys for same preferences', async () => {
      ;(kvStore.get as jest.Mock).mockResolvedValue(null)

      await LookCacheService.getCachedLooks({ sex: 'female', season: 'spring' })
      const firstCall = (kvStore.get as jest.Mock).mock.calls[0][0]

      await LookCacheService.getCachedLooks({ sex: 'female', season: 'spring' })
      const secondCall = (kvStore.get as jest.Mock).mock.calls[1][0]

      expect(firstCall).toBe(secondCall)
    })

    it('should generate different cache keys for different preferences', async () => {
      ;(kvStore.get as jest.Mock).mockResolvedValue(null)

      await LookCacheService.getCachedLooks({ sex: 'female', season: 'spring' })
      const femaleSpringKey = (kvStore.get as jest.Mock).mock.calls[0][0]

      await LookCacheService.getCachedLooks({ sex: 'male', season: 'winter' })
      const maleWinterKey = (kvStore.get as jest.Mock).mock.calls[1][0]

      expect(femaleSpringKey).not.toBe(maleWinterKey)
    })
  })
})