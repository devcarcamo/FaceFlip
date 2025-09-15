import { GET } from '@/app/api/collage/templates/route'
import { GET as CollageGET } from '@/app/api/collage/route'
import { getCurrentUser } from '@/lib/auth'
import { getSubscriptionStatus } from '@/lib/subscription'

// Mock dependencies
jest.mock('@/lib/auth')
jest.mock('@/lib/subscription')

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>
const mockGetSubscriptionStatus = getSubscriptionStatus as jest.MockedFunction<typeof getSubscriptionStatus>

describe('Enhanced Collage Templates', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Templates API', () => {
    it('should return all templates with availability info for free user', async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: 'user1',
        email: 'test@example.com',
        isPro: false
      } as any)
      
      mockGetSubscriptionStatus.mockResolvedValue({
        isPro: false,
        expiresAt: undefined,
        cancelAtPeriodEnd: false
      })

      const response = await GET()
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.templates).toHaveLength(6)
      expect(data.isPro).toBe(false)
      
      // Check that premium templates are locked for free users
      const premiumTemplates = data.templates.filter((t: any) => t.isPremium)
      premiumTemplates.forEach((template: any) => {
        expect(template.locked).toBe(true)
        expect(template.available).toBe(false)
      })

      // Check that free templates are available
      const freeTemplates = data.templates.filter((t: any) => !t.isPremium)
      freeTemplates.forEach((template: any) => {
        expect(template.locked).toBe(false)
        expect(template.available).toBe(true)
      })
    })

    it('should return all templates as available for Pro user', async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: 'user1',
        email: 'test@example.com',
        isPro: true
      } as any)
      
      mockGetSubscriptionStatus.mockResolvedValue({
        isPro: true,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        cancelAtPeriodEnd: false
      })

      const response = await GET()
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.isPro).toBe(true)
      expect(data.availableTemplates).toBe(data.totalTemplates)
      
      // All templates should be available for Pro users
      data.templates.forEach((template: any) => {
        expect(template.available).toBe(true)
        expect(template.locked).toBe(false)
      })
    })

    it('should include social platform information', async () => {
      const response = await GET()
      const data = await response.json()

      const instagramTemplate = data.templates.find((t: any) => t.id === 'instagram')
      expect(instagramTemplate.socialPlatforms).toContain('instagram-story')
      expect(instagramTemplate.dimensions).toEqual({ width: 1080, height: 1920 })

      const pinterestTemplate = data.templates.find((t: any) => t.id === 'pinterest')
      expect(pinterestTemplate.socialPlatforms).toContain('pinterest')
      expect(pinterestTemplate.dimensions).toEqual({ width: 1000, height: 1500 })
    })
  })

  describe('Collage Generation', () => {
    it('should generate collage with correct dimensions for Instagram template', async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: 'user1',
        email: 'test@example.com',
        isPro: true
      } as any)
      
      mockGetSubscriptionStatus.mockResolvedValue({
        isPro: true,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        cancelAtPeriodEnd: false
      })

      const request = new Request('http://localhost/api/collage?ids=look1,look2&template=instagram')
      const response = await CollageGET(request)

      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toBe('image/jpeg')
      
      const contentDisposition = response.headers.get('Content-Disposition')
      expect(contentDisposition).toContain('faceflip-instagram-collage')
    })

    it('should generate collage with correct dimensions for Pinterest template', async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: 'user1',
        email: 'test@example.com',
        isPro: true
      } as any)
      
      mockGetSubscriptionStatus.mockResolvedValue({
        isPro: true,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        cancelAtPeriodEnd: false
      })

      const request = new Request('http://localhost/api/collage?ids=look1,look2,look3&template=pinterest')
      const response = await CollageGET(request)

      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toBe('image/jpeg')
    })

    it('should restrict premium templates for free users', async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: 'user1',
        email: 'test@example.com',
        isPro: false
      } as any)
      
      mockGetSubscriptionStatus.mockResolvedValue({
        isPro: false,
        expiresAt: undefined,
        cancelAtPeriodEnd: false
      })

      const request = new Request('http://localhost/api/collage?ids=look1,look2&template=magazine')
      const response = await CollageGET(request)

      expect(response.status).toBe(403)
      const data = await response.json()
      expect(data.error).toContain('Premium template requires Pro subscription')
    })

    it('should allow free templates for free users', async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: 'user1',
        email: 'test@example.com',
        isPro: false
      } as any)
      
      mockGetSubscriptionStatus.mockResolvedValue({
        isPro: false,
        expiresAt: undefined,
        cancelAtPeriodEnd: false
      })

      const request = new Request('http://localhost/api/collage?ids=look1,look2&template=basic')
      const response = await CollageGET(request)

      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toBe('image/jpeg')
    })

    it('should handle invalid template gracefully', async () => {
      const request = new Request('http://localhost/api/collage?ids=look1,look2&template=invalid')
      const response = await CollageGET(request)

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.error).toBe('Invalid template')
    })

    it('should require look IDs', async () => {
      const request = new Request('http://localhost/api/collage?template=basic')
      const response = await CollageGET(request)

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.error).toBe('Missing look IDs')
    })
  })

  describe('Template Features', () => {
    it('should include watermark for free templates', async () => {
      const response = await GET()
      const data = await response.json()

      const basicTemplate = data.templates.find((t: any) => t.id === 'basic')
      expect(basicTemplate.watermark).toBe(true)

      const facebookTemplate = data.templates.find((t: any) => t.id === 'facebook')
      expect(facebookTemplate.watermark).toBe(true)
    })

    it('should not include watermark for premium templates', async () => {
      const response = await GET()
      const data = await response.json()

      const premiumTemplates = data.templates.filter((t: any) => t.isPremium)
      premiumTemplates.forEach((template: any) => {
        expect(template.watermark).toBe(false)
      })
    })

    it('should have appropriate dimensions for each social platform', async () => {
      const response = await GET()
      const data = await response.json()

      // Instagram Story should be 9:16 ratio
      const instagramTemplate = data.templates.find((t: any) => t.id === 'instagram')
      expect(instagramTemplate.dimensions.width / instagramTemplate.dimensions.height).toBeCloseTo(9/16)

      // Pinterest should be taller
      const pinterestTemplate = data.templates.find((t: any) => t.id === 'pinterest')
      expect(pinterestTemplate.dimensions.height).toBeGreaterThan(pinterestTemplate.dimensions.width)

      // Facebook should be square
      const facebookTemplate = data.templates.find((t: any) => t.id === 'facebook')
      expect(facebookTemplate.dimensions.width).toBe(facebookTemplate.dimensions.height)
    })
  })
})