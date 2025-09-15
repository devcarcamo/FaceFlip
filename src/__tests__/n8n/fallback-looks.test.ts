// Tests for fallback looks system
import { FallbackLooksService } from '@/lib/fallback-looks'

describe('FallbackLooksService', () => {
  describe('getFallbackLooks', () => {
    it('should return universal looks for unspecified sex', () => {
      const looks = FallbackLooksService.getFallbackLooks({
        sex: 'unspecified',
        count: 3
      })

      expect(looks).toHaveLength(3)
      looks.forEach(look => {
        expect(look).toHaveProperty('id')
        expect(look).toHaveProperty('desc')
        expect(look).toHaveProperty('keywords')
        expect(look).toHaveProperty('commission')
        expect(look).toHaveProperty('imageUrl')
        expect(look).toHaveProperty('affiliateUrl')
        expect(typeof look.commission).toBe('number')
        expect(look.commission).toBeGreaterThan(0)
      })
    })

    it('should return female-specific looks for female users', () => {
      const looks = FallbackLooksService.getFallbackLooks({
        sex: 'female',
        count: 10 // Request more to ensure we get female-specific looks
      })

      expect(looks.length).toBeGreaterThan(0)
      
      // Should include both female-specific and universal looks
      const descriptions = looks.map(look => look.desc.toLowerCase())
      const hasFemaleLooks = descriptions.some(desc => 
        desc.includes('vestido') || desc.includes('falda') || desc.includes('blusa') || desc.includes('boho') || desc.includes('elegante')
      )
      
      expect(hasFemaleLooks).toBe(true)
    })

    it('should return male-specific looks for male users', () => {
      const looks = FallbackLooksService.getFallbackLooks({
        sex: 'male',
        count: 5
      })

      expect(looks).toHaveLength(5)
      
      // Should include both male-specific and universal looks
      const descriptions = looks.map(look => look.desc.toLowerCase())
      const hasMaleLooks = descriptions.some(desc => 
        desc.includes('traje') || desc.includes('camisa') || desc.includes('polo')
      )
      
      expect(hasMaleLooks).toBe(true)
    })

    it('should handle different sex format variations', () => {
      const testCases = ['female', 'mujer', 'f', 'FEMALE']
      
      testCases.forEach(sex => {
        const looks = FallbackLooksService.getFallbackLooks({
          sex,
          count: 3
        })
        
        expect(looks).toHaveLength(3)
        expect(looks.every(look => look.id && look.desc)).toBe(true)
      })
    })

    it('should apply seasonal modifiers to keywords', () => {
      const springLooks = FallbackLooksService.getFallbackLooks({
        season: 'spring',
        count: 2
      })

      springLooks.forEach(look => {
        expect(look.keywords).toContain('primavera')
      })

      const winterLooks = FallbackLooksService.getFallbackLooks({
        season: 'winter',
        count: 2
      })

      winterLooks.forEach(look => {
        expect(look.keywords).toContain('invierno')
      })
    })

    it('should return unique IDs for each look', () => {
      const looks = FallbackLooksService.getFallbackLooks({
        count: 10
      })

      const ids = looks.map(look => look.id)
      const uniqueIds = new Set(ids)
      
      expect(uniqueIds.size).toBe(ids.length)
    })

    it('should handle requests for more looks than available', () => {
      const looks = FallbackLooksService.getFallbackLooks({
        sex: 'unspecified',
        count: 100 // More than available universal looks
      })

      // Should return all available looks without error
      expect(looks.length).toBeGreaterThan(0)
      expect(looks.length).toBeLessThanOrEqual(100)
    })

    it('should shuffle looks to provide variety', () => {
      const looks1 = FallbackLooksService.getFallbackLooks({
        sex: 'unspecified',
        count: 5
      })

      const looks2 = FallbackLooksService.getFallbackLooks({
        sex: 'unspecified',
        count: 5
      })

      // Due to shuffling, the order should likely be different
      // (This test might occasionally fail due to randomness, but very unlikely)
      const order1 = looks1.map(look => look.desc)
      const order2 = looks2.map(look => look.desc)
      
      expect(order1).not.toEqual(order2)
    })

    it('should default to 5 looks when count is not specified', () => {
      const looks = FallbackLooksService.getFallbackLooks({
        sex: 'unspecified'
      })

      expect(looks).toHaveLength(5)
    })

    it('should handle edge case of 0 count', () => {
      const looks = FallbackLooksService.getFallbackLooks({
        count: 0
      })

      expect(looks).toHaveLength(0)
    })
  })

  describe('getRandomFallbackLook', () => {
    it('should return a single random look', () => {
      const look = FallbackLooksService.getRandomFallbackLook()

      expect(look).toHaveProperty('id')
      expect(look).toHaveProperty('desc')
      expect(look).toHaveProperty('keywords')
      expect(look).toHaveProperty('commission')
      expect(look).toHaveProperty('imageUrl')
      expect(look).toHaveProperty('affiliateUrl')
    })

    it('should respect sex parameter', () => {
      const femaleLook = FallbackLooksService.getRandomFallbackLook('female')
      const maleLook = FallbackLooksService.getRandomFallbackLook('male')

      expect(femaleLook).toBeDefined()
      expect(maleLook).toBeDefined()
      
      // They should be different (with high probability)
      expect(femaleLook.id).not.toBe(maleLook.id)
    })
  })

  describe('validateLook', () => {
    it('should validate correct look objects', () => {
      const validLook = {
        id: 'test-1',
        desc: 'Test look',
        keywords: 'test,look',
        commission: 0.1,
        imageUrl: 'https://example.com/image.jpg',
        affiliateUrl: 'https://example.com/affiliate'
      }

      expect(FallbackLooksService.validateLook(validLook)).toBe(true)
    })

    it('should reject invalid look objects', () => {
      const invalidLooks = [
        null,
        undefined,
        {},
        { id: 'test' }, // Missing required fields
        { 
          id: 'test',
          desc: 'Test',
          keywords: 'test',
          commission: 'invalid', // Wrong type
          imageUrl: 'url',
          affiliateUrl: 'url'
        },
        {
          id: 123, // Wrong type
          desc: 'Test',
          keywords: 'test',
          commission: 0.1,
          imageUrl: 'url',
          affiliateUrl: 'url'
        }
      ]

      invalidLooks.forEach(look => {
        expect(FallbackLooksService.validateLook(look)).toBe(false)
      })
    })
  })

  describe('Look Quality', () => {
    it('should have reasonable commission rates', () => {
      const looks = FallbackLooksService.getFallbackLooks({ count: 20 })

      looks.forEach(look => {
        expect(look.commission).toBeGreaterThan(0)
        expect(look.commission).toBeLessThan(1) // Less than 100%
        expect(look.commission).toBeGreaterThanOrEqual(0.05) // At least 5%
      })
    })

    it('should have meaningful descriptions', () => {
      const looks = FallbackLooksService.getFallbackLooks({ count: 10 })

      looks.forEach(look => {
        expect(look.desc.length).toBeGreaterThan(10)
        expect(look.desc).not.toBe('')
        expect(look.keywords.length).toBeGreaterThan(5)
        expect(look.keywords).toContain(',') // Should have multiple keywords
      })
    })

    it('should have valid URLs', () => {
      const looks = FallbackLooksService.getFallbackLooks({ count: 5 })

      looks.forEach(look => {
        expect(look.imageUrl).toMatch(/^https?:\/\//)
        expect(look.affiliateUrl).toMatch(/^https?:\/\//)
      })
    })
  })
})