// Tests for OpenAI response validation
import { OpenAIValidator } from '@/lib/openai-validator'

describe('OpenAIValidator', () => {
  describe('validateLooksResponse', () => {
    it('should validate a correct response', () => {
      const validResponse = [
        {
          id: 'look-1',
          desc: 'Casual summer outfit with jeans and t-shirt',
          keywords: 'casual,summer,jeans,tshirt',
          commission: 0.08,
          imageUrl: 'https://example.com/image1.jpg',
          affiliateUrl: 'https://example.com/affiliate1'
        },
        {
          id: 'look-2',
          desc: 'Elegant evening dress for special occasions',
          keywords: 'elegant,evening,dress,formal',
          commission: '12%',
          imageUrl: 'https://example.com/image2.jpg',
          affiliateUrl: 'https://example.com/affiliate2'
        }
      ]

      const result = OpenAIValidator.validateLooksResponse(validResponse)

      expect(result.isValid).toBe(true)
      expect(result.validLooks).toHaveLength(2)
      expect(result.originalCount).toBe(2)
      expect(result.validCount).toBe(2)
      expect(result.errors).toHaveLength(0)
      
      // Check commission conversion from percentage
      expect(result.validLooks[1].commission).toBe(0.12)
    })

    it('should reject non-array responses', () => {
      const invalidResponse = { not: 'an array' }

      const result = OpenAIValidator.validateLooksResponse(invalidResponse)

      expect(result.isValid).toBe(false)
      expect(result.validLooks).toHaveLength(0)
      expect(result.errors).toContain('Response is not an array')
    })

    it('should reject empty array responses', () => {
      const emptyResponse: any[] = []

      const result = OpenAIValidator.validateLooksResponse(emptyResponse)

      expect(result.isValid).toBe(false)
      expect(result.validLooks).toHaveLength(0)
      expect(result.errors).toContain('Response array is empty')
    })

    it('should filter out invalid looks and keep valid ones', () => {
      const mixedResponse = [
        {
          id: 'valid-1',
          desc: 'Valid look description',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'https://example.com/valid.jpg',
          affiliateUrl: 'https://example.com/valid'
        },
        {
          id: 'invalid-1',
          desc: 'Short', // Too short description
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'https://example.com/invalid.jpg',
          affiliateUrl: 'https://example.com/invalid'
        },
        {
          id: 'invalid-2',
          desc: 'Valid description',
          keywords: 'onlyone', // Not enough keywords
          commission: 0.1,
          imageUrl: 'https://example.com/invalid.jpg',
          affiliateUrl: 'https://example.com/invalid'
        },
        {
          id: 'valid-2',
          desc: 'Another valid look description',
          keywords: 'another,valid,set',
          commission: 0.15,
          imageUrl: 'https://example.com/valid2.jpg',
          affiliateUrl: 'https://example.com/valid2'
        }
      ]

      const result = OpenAIValidator.validateLooksResponse(mixedResponse)

      expect(result.isValid).toBe(true)
      expect(result.validLooks).toHaveLength(2)
      expect(result.originalCount).toBe(4)
      expect(result.validCount).toBe(2)
      expect(result.errors.length).toBeGreaterThan(0)
      expect(result.warnings).toContain('2 out of 4 looks were invalid and filtered out')
    })

    it('should handle alternative field names', () => {
      const responseWithAlternativeFields = [
        {
          lookId: 'alt-1', // Alternative to 'id'
          description: 'Look with alternative field names', // Alternative to 'desc'
          tags: ['alternative', 'fields'], // Alternative to 'keywords'
          commission: '8%',
          image: 'https://example.com/alt.jpg', // Alternative to 'imageUrl'
          url: 'https://example.com/alt' // Alternative to 'affiliateUrl'
        }
      ]

      const result = OpenAIValidator.validateLooksResponse(responseWithAlternativeFields)

      expect(result.isValid).toBe(true)
      expect(result.validLooks).toHaveLength(1)
      expect(result.validLooks[0].id).toBe('alt-1')
      expect(result.validLooks[0].desc).toBe('Look with alternative field names')
      expect(result.validLooks[0].keywords).toBe('alternative,fields')
      expect(result.validLooks[0].commission).toBe(0.08)
    })

    it('should warn about unusually high number of looks', () => {
      const manyLooks = Array.from({ length: 25 }, (_, i) => ({
        id: `look-${i}`,
        desc: `Look description ${i}`,
        keywords: 'test,many,looks',
        commission: 0.1,
        imageUrl: `https://example.com/image${i}.jpg`,
        affiliateUrl: `https://example.com/affiliate${i}`
      }))

      const result = OpenAIValidator.validateLooksResponse(manyLooks)

      expect(result.isValid).toBe(true)
      expect(result.warnings.some(w => w.includes('unusually high'))).toBe(true)
    })
  })

  describe('Individual Field Validation', () => {
    describe('Description Validation', () => {
      it('should accept valid descriptions', () => {
        const validLook = {
          id: 'test',
          desc: 'This is a valid description with enough characters',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([validLook])
        expect(result.isValid).toBe(true)
      })

      it('should reject too short descriptions', () => {
        const shortDescLook = {
          id: 'test',
          desc: 'Short',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([shortDescLook])
        expect(result.isValid).toBe(false)
        expect(result.errors.some(e => e.includes('too short'))).toBe(true)
      })

      it('should warn about suspicious descriptions', () => {
        const suspiciousLook = {
          id: 'test',
          desc: 'This is a test placeholder description',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([suspiciousLook])
        expect(result.warnings.some(w => w.includes('suspicious content'))).toBe(true)
      })
    })

    describe('Keywords Validation', () => {
      it('should accept string keywords', () => {
        const stringKeywordsLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'keyword1,keyword2,keyword3',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([stringKeywordsLook])
        expect(result.isValid).toBe(true)
      })

      it('should accept array keywords', () => {
        const arrayKeywordsLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: ['keyword1', 'keyword2', 'keyword3'],
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([arrayKeywordsLook])
        expect(result.isValid).toBe(true)
        expect(result.validLooks[0].keywords).toBe('keyword1,keyword2,keyword3')
      })

      it('should reject insufficient keywords', () => {
        const fewKeywordsLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'onlyone',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([fewKeywordsLook])
        expect(result.isValid).toBe(false)
        expect(result.errors.some(e => e.includes('At least 2 keywords'))).toBe(true)
      })
    })

    describe('Commission Validation', () => {
      it('should handle percentage strings', () => {
        const percentageLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: '15%',
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([percentageLook])
        expect(result.isValid).toBe(true)
        expect(result.validLooks[0].commission).toBe(0.15)
      })

      it('should handle decimal numbers', () => {
        const decimalLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: 0.12,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([decimalLook])
        expect(result.isValid).toBe(true)
        expect(result.validLooks[0].commission).toBe(0.12)
      })

      it('should use default commission when missing', () => {
        const noCommissionLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([noCommissionLook])
        expect(result.isValid).toBe(true)
        expect(result.validLooks[0].commission).toBe(0.08) // Default 8%
        expect(result.warnings.some(w => w.includes('using default 8%'))).toBe(true)
      })

      it('should reject negative commissions', () => {
        const negativeCommissionLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: -0.05,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([negativeCommissionLook])
        expect(result.isValid).toBe(false)
        expect(result.errors.some(e => e.includes('cannot be negative'))).toBe(true)
      })
    })

    describe('URL Validation', () => {
      it('should accept valid HTTP URLs', () => {
        const validUrlLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'http://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([validUrlLook])
        expect(result.isValid).toBe(true)
      })

      it('should reject invalid URLs', () => {
        const invalidUrlLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'not-a-url',
          affiliateUrl: 'also-not-a-url'
        }

        const result = OpenAIValidator.validateLooksResponse([invalidUrlLook])
        expect(result.isValid).toBe(false)
        expect(result.errors.some(e => e.includes('must start with http'))).toBe(true)
      })

      it('should warn about placeholder URLs', () => {
        const placeholderUrlLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'https://via.placeholder.com/300x400',
          affiliateUrl: 'https://example.com/affiliate'
        }

        const result = OpenAIValidator.validateLooksResponse([placeholderUrlLook])
        expect(result.isValid).toBe(true)
        expect(result.warnings.some(w => w.includes('placeholder'))).toBe(true)
      })
    })

    describe('Optional Fields', () => {
      it('should handle optional price field', () => {
        const withPriceLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate',
          price: '$29.99'
        }

        const result = OpenAIValidator.validateLooksResponse([withPriceLook])
        expect(result.isValid).toBe(true)
        expect(result.validLooks[0].price).toBe(29.99)
      })

      it('should handle optional brand and category fields', () => {
        const withExtraFieldsLook = {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: 0.1,
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate',
          brand: 'Test Brand',
          category: 'Casual Wear'
        }

        const result = OpenAIValidator.validateLooksResponse([withExtraFieldsLook])
        expect(result.isValid).toBe(true)
        expect(result.validLooks[0].brand).toBe('Test Brand')
        expect(result.validLooks[0].category).toBe('Casual Wear')
      })
    })
  })

  describe('Error Handling', () => {
    it('should handle validation errors gracefully', () => {
      const malformedResponse = [
        null,
        undefined,
        'not an object',
        123
      ]

      const result = OpenAIValidator.validateLooksResponse(malformedResponse)
      expect(result.isValid).toBe(false)
      expect(result.validLooks).toHaveLength(0)
      expect(result.errors.length).toBeGreaterThan(0)
    })

    it('should handle exceptions during validation', () => {
      // Create a response that might cause validation errors
      const problematicResponse = [
        {
          id: 'test',
          desc: 'Valid description',
          keywords: 'valid,keywords',
          commission: 'invalid-commission-format',
          imageUrl: 'https://example.com/image.jpg',
          affiliateUrl: 'https://example.com/affiliate'
        }
      ]

      const result = OpenAIValidator.validateLooksResponse(problematicResponse)
      expect(result.isValid).toBe(false)
      expect(result.errors.some(e => e.includes('not a valid number'))).toBe(true)
    })
  })
})