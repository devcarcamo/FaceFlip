// Look caching service to reduce N8N/OpenAI calls
import { kvStore } from '@/lib/kv'
import crypto from 'crypto'

export interface CachedLook {
  id: string
  desc: string
  keywords: string
  commission: number
  imageUrl: string
  affiliateUrl: string
}

export interface LookCacheEntry {
  looks: CachedLook[]
  timestamp: number
  sex: string
  season: string
  expiresAt: number
}

export interface CacheOptions {
  sex?: string
  season?: string
  ttl?: number // Time to live in seconds
}

export class LookCacheService {
  private static readonly DEFAULT_TTL = 3600 // 1 hour in seconds
  private static readonly CACHE_PREFIX = 'look_cache:'
  private static readonly MAX_CACHE_ENTRIES = 1000
  private static readonly CLEANUP_INTERVAL = 300 // 5 minutes

  /**
   * Generate a cache key based on user preferences
   */
  private static generateCacheKey(sex: string = 'unspecified', season: string = 'current'): string {
    const normalizedSex = sex.toLowerCase().trim()
    const normalizedSeason = season.toLowerCase().trim()
    
    // Create a hash of the preferences for consistent caching
    const preferencesString = `${normalizedSex}:${normalizedSeason}`
    const hash = crypto.createHash('md5').update(preferencesString).digest('hex').substring(0, 8)
    
    return `${this.CACHE_PREFIX}${hash}`
  }

  /**
   * Get cached looks for given preferences
   */
  static async getCachedLooks(options: CacheOptions = {}): Promise<CachedLook[] | null> {
    try {
      const { sex = 'unspecified', season = 'current' } = options
      const cacheKey = this.generateCacheKey(sex, season)
      
      console.log(`[LOOK-CACHE] Checking cache for key: ${cacheKey}`)
      
      const cachedData = await kvStore.get(cacheKey)
      
      if (!cachedData) {
        console.log(`[LOOK-CACHE] Cache miss for preferences: sex=${sex}, season=${season}`)
        return null
      }

      const cacheEntry: LookCacheEntry = typeof cachedData === 'string' 
        ? JSON.parse(cachedData) 
        : cachedData

      // Check if cache entry has expired
      const now = Date.now()
      if (now > cacheEntry.expiresAt) {
        console.log(`[LOOK-CACHE] Cache expired for key: ${cacheKey}`)
        await kvStore.del(cacheKey) // Clean up expired entry
        return null
      }

      console.log(`[LOOK-CACHE] Cache hit! Found ${cacheEntry.looks.length} looks for preferences: sex=${sex}, season=${season}`)
      
      // Validate cached looks
      const validLooks = cacheEntry.looks.filter(look => this.validateCachedLook(look))
      
      if (validLooks.length === 0) {
        console.warn(`[LOOK-CACHE] All cached looks were invalid, removing cache entry`)
        await kvStore.del(cacheKey)
        return null
      }

      if (validLooks.length !== cacheEntry.looks.length) {
        console.warn(`[LOOK-CACHE] Some cached looks were invalid (${cacheEntry.looks.length - validLooks.length} removed)`)
      }

      return validLooks

    } catch (error) {
      console.error('[LOOK-CACHE] Error retrieving cached looks:', error)
      return null
    }
  }

  /**
   * Cache generated looks
   */
  static async cacheLooks(
    looks: CachedLook[], 
    options: CacheOptions = {}
  ): Promise<boolean> {
    try {
      const { sex = 'unspecified', season = 'current', ttl = this.DEFAULT_TTL } = options
      const cacheKey = this.generateCacheKey(sex, season)
      
      // Validate looks before caching
      const validLooks = looks.filter(look => this.validateCachedLook(look))
      
      if (validLooks.length === 0) {
        console.warn('[LOOK-CACHE] No valid looks to cache')
        return false
      }

      const now = Date.now()
      const cacheEntry: LookCacheEntry = {
        looks: validLooks,
        timestamp: now,
        sex,
        season,
        expiresAt: now + (ttl * 1000)
      }

      await kvStore.setex(cacheKey, ttl, JSON.stringify(cacheEntry))
      
      console.log(`[LOOK-CACHE] Cached ${validLooks.length} looks for preferences: sex=${sex}, season=${season}, TTL=${ttl}s`)
      
      // Schedule cleanup if needed
      this.scheduleCleanup()
      
      return true

    } catch (error) {
      console.error('[LOOK-CACHE] Error caching looks:', error)
      return false
    }
  }

  /**
   * Validate a cached look object
   */
  private static validateCachedLook(look: any): look is CachedLook {
    return (
      look !== null &&
      typeof look === 'object' &&
      typeof look.id === 'string' &&
      typeof look.desc === 'string' &&
      typeof look.keywords === 'string' &&
      typeof look.commission === 'number' &&
      typeof look.imageUrl === 'string' &&
      typeof look.affiliateUrl === 'string' &&
      look.id.length > 0 &&
      look.desc.length > 0 &&
      look.commission >= 0 &&
      look.commission <= 1 &&
      look.imageUrl.startsWith('http') &&
      look.affiliateUrl.startsWith('http')
    )
  }

  /**
   * Clear cache for specific preferences
   */
  static async clearCache(options: CacheOptions = {}): Promise<boolean> {
    try {
      const { sex = 'unspecified', season = 'current' } = options
      const cacheKey = this.generateCacheKey(sex, season)
      
      const result = await kvStore.del(cacheKey)
      console.log(`[LOOK-CACHE] Cleared cache for key: ${cacheKey}`)
      
      return result > 0

    } catch (error) {
      console.error('[LOOK-CACHE] Error clearing cache:', error)
      return false
    }
  }

  /**
   * Clear all look caches
   */
  static async clearAllCaches(): Promise<number> {
    try {
      // This is a simplified implementation
      // In a real Redis environment, you'd use SCAN with pattern matching
      let clearedCount = 0
      
      // Clear common cache combinations
      const commonCombinations = [
        { sex: 'unspecified', season: 'current' },
        { sex: 'unspecified', season: 'spring' },
        { sex: 'unspecified', season: 'summer' },
        { sex: 'unspecified', season: 'autumn' },
        { sex: 'unspecified', season: 'winter' },
        { sex: 'female', season: 'current' },
        { sex: 'female', season: 'spring' },
        { sex: 'female', season: 'summer' },
        { sex: 'female', season: 'autumn' },
        { sex: 'female', season: 'winter' },
        { sex: 'male', season: 'current' },
        { sex: 'male', season: 'spring' },
        { sex: 'male', season: 'summer' },
        { sex: 'male', season: 'autumn' },
        { sex: 'male', season: 'winter' }
      ]

      for (const combo of commonCombinations) {
        const cleared = await this.clearCache(combo)
        if (cleared) clearedCount++
      }

      console.log(`[LOOK-CACHE] Cleared ${clearedCount} cache entries`)
      return clearedCount

    } catch (error) {
      console.error('[LOOK-CACHE] Error clearing all caches:', error)
      return 0
    }
  }

  /**
   * Get cache statistics
   */
  static async getCacheStats(): Promise<{
    totalEntries: number
    estimatedSize: number
    oldestEntry?: number
    newestEntry?: number
  }> {
    try {
      // This is a simplified implementation
      // In production, you'd want more sophisticated cache monitoring
      let totalEntries = 0
      let estimatedSize = 0
      let oldestEntry: number | undefined
      let newestEntry: number | undefined

      const commonCombinations = [
        { sex: 'unspecified', season: 'current' },
        { sex: 'female', season: 'current' },
        { sex: 'male', season: 'current' }
      ]

      for (const combo of commonCombinations) {
        const cacheKey = this.generateCacheKey(combo.sex, combo.season)
        const exists = await kvStore.exists(cacheKey)
        
        if (exists) {
          totalEntries++
          
          try {
            const cachedData = await kvStore.get(cacheKey)
            if (cachedData) {
              const cacheEntry: LookCacheEntry = typeof cachedData === 'string' 
                ? JSON.parse(cachedData) 
                : cachedData
              
              estimatedSize += JSON.stringify(cacheEntry).length
              
              if (!oldestEntry || cacheEntry.timestamp < oldestEntry) {
                oldestEntry = cacheEntry.timestamp
              }
              
              if (!newestEntry || cacheEntry.timestamp > newestEntry) {
                newestEntry = cacheEntry.timestamp
              }
            }
          } catch (error) {
            console.warn(`[LOOK-CACHE] Error reading cache entry ${cacheKey}:`, error)
          }
        }
      }

      return {
        totalEntries,
        estimatedSize,
        oldestEntry,
        newestEntry
      }

    } catch (error) {
      console.error('[LOOK-CACHE] Error getting cache stats:', error)
      return {
        totalEntries: 0,
        estimatedSize: 0
      }
    }
  }

  /**
   * Schedule periodic cleanup of expired entries
   */
  private static scheduleCleanup(): void {
    // In a production environment, you'd want to implement this with a proper job queue
    // For now, we'll just log that cleanup should be scheduled
    console.log('[LOOK-CACHE] Cleanup scheduled (implement with job queue in production)')
  }

  /**
   * Warm up cache with common look combinations
   */
  static async warmUpCache(generateLooksFunction: (sex: string, season: string) => Promise<CachedLook[]>): Promise<void> {
    console.log('[LOOK-CACHE] Starting cache warm-up...')
    
    const commonCombinations = [
      { sex: 'unspecified', season: 'current' },
      { sex: 'female', season: 'current' },
      { sex: 'male', season: 'current' }
    ]

    for (const combo of commonCombinations) {
      try {
        // Check if already cached
        const cached = await this.getCachedLooks(combo)
        if (cached) {
          console.log(`[LOOK-CACHE] Skipping warm-up for ${combo.sex}/${combo.season} - already cached`)
          continue
        }

        // Generate and cache looks
        const looks = await generateLooksFunction(combo.sex, combo.season)
        if (looks.length > 0) {
          await this.cacheLooks(looks, combo)
          console.log(`[LOOK-CACHE] Warmed up cache for ${combo.sex}/${combo.season}`)
        }

        // Add small delay to avoid overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 1000))

      } catch (error) {
        console.error(`[LOOK-CACHE] Error warming up cache for ${combo.sex}/${combo.season}:`, error)
      }
    }

    console.log('[LOOK-CACHE] Cache warm-up completed')
  }
}