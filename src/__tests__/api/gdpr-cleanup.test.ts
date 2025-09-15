import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals'
import { NextRequest } from 'next/server'
import { POST as cleanupPost } from '@/app/api/cleanup/route'
import { POST as adminPost, GET as adminGet } from '@/app/api/admin/cleanup/route'
import { GET as cronGet } from '@/app/api/cron/gdpr-cleanup/route'

// Mock the GDPR cleanup service
jest.mock('@/lib/gdpr-cleanup', () => ({
  GDPRCleanupService: {
    executeCleanup: jest.fn(),
    cleanupUserData: jest.fn(),
    getCleanupStats: jest.fn()
  }
}))

// Mock KV store
jest.mock('@/lib/kv', () => ({
  kvStore: {
    spop: jest.fn()
  }
}))

// Mock S3 client
jest.mock('@/lib/s3', () => ({
  s3Client: {
    send: jest.fn()
  }
}))

const { GDPRCleanupService } = require('@/lib/gdpr-cleanup')
const { kvStore } = require('@/lib/kv')

describe('GDPR Cleanup API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    // Set up environment variables for tests
    process.env.ADMIN_SECRET_KEY = 'test-admin-key'
    process.env.CRON_SECRET = 'test-cron-secret'
  })

  afterEach(() => {
    delete process.env.ADMIN_SECRET_KEY
    delete process.env.CRON_SECRET
  })

  describe('/api/cleanup', () => {
    it('should execute GDPR cleanup when type is gdpr', async () => {
      const mockResult = {
        deletedSessions: 5,
        deletedS3Objects: 5,
        errors: []
      }
      GDPRCleanupService.executeCleanup.mockResolvedValue(mockResult)

      const request = new NextRequest('http://localhost/api/cleanup', {
        method: 'POST',
        body: JSON.stringify({
          type: 'gdpr',
          dryRun: false,
          maxAge: 24
        })
      })

      const response = await cleanupPost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.type).toBe('gdpr')
      expect(data.deletedSessions).toBe(5)
      expect(data.deletedS3Objects).toBe(5)
      expect(GDPRCleanupService.executeCleanup).toHaveBeenCalledWith({
        dryRun: false,
        maxAge: 24,
        batchSize: 100
      })
    })

    it('should execute legacy cleanup when type is legacy', async () => {
      kvStore.spop.mockResolvedValue(['temp1.jpg', 'temp2.jpg'])
      
      const request = new NextRequest('http://localhost/api/cleanup', {
        method: 'POST',
        body: JSON.stringify({
          type: 'legacy',
          dryRun: true
        })
      })

      const response = await cleanupPost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.type).toBe('legacy')
      expect(data.deletedCount).toBe(2)
    })

    it('should default to legacy cleanup when no type specified', async () => {
      kvStore.spop.mockResolvedValue([])
      
      const request = new NextRequest('http://localhost/api/cleanup', {
        method: 'POST',
        body: JSON.stringify({})
      })

      const response = await cleanupPost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.type).toBe('legacy')
    })
  })

  describe('/api/admin/cleanup', () => {
    it('should require admin authentication', async () => {
      const request = new NextRequest('http://localhost/api/admin/cleanup', {
        method: 'POST',
        body: JSON.stringify({ action: 'cleanup' })
      })

      const response = await adminPost(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toContain('Unauthorized')
    })

    it('should execute cleanup with valid admin auth', async () => {
      const mockResult = {
        deletedSessions: 3,
        deletedS3Objects: 3,
        errors: []
      }
      GDPRCleanupService.executeCleanup.mockResolvedValue(mockResult)

      const request = new NextRequest('http://localhost/api/admin/cleanup', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer test-admin-key'
        },
        body: JSON.stringify({
          action: 'cleanup',
          dryRun: true,
          maxAge: 48
        })
      })

      const response = await adminPost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.action).toBe('cleanup')
      expect(data.dryRun).toBe(true)
      expect(data.result).toEqual(mockResult)
    })

    it('should execute user cleanup', async () => {
      const mockResult = {
        deletedSessions: 2,
        deletedS3Objects: 2,
        errors: []
      }
      GDPRCleanupService.cleanupUserData.mockResolvedValue(mockResult)

      const request = new NextRequest('http://localhost/api/admin/cleanup', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer test-admin-key'
        },
        body: JSON.stringify({
          action: 'cleanup-user',
          userId: 'user123'
        })
      })

      const response = await adminPost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.action).toBe('cleanup-user')
      expect(data.userId).toBe('user123')
      expect(GDPRCleanupService.cleanupUserData).toHaveBeenCalledWith('user123')
    })

    it('should return stats', async () => {
      const mockStats = {
        totalCleanups: 10,
        totalSessionsDeleted: 50,
        totalS3ObjectsDeleted: 50,
        lastCleanup: new Date()
      }
      GDPRCleanupService.getCleanupStats.mockResolvedValue(mockStats)

      const request = new NextRequest('http://localhost/api/admin/cleanup', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer test-admin-key'
        },
        body: JSON.stringify({
          action: 'stats',
          days: 7
        })
      })

      const response = await adminPost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.action).toBe('stats')
      expect(data.stats).toEqual(mockStats)
    })

    it('should handle invalid action', async () => {
      const request = new NextRequest('http://localhost/api/admin/cleanup', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer test-admin-key'
        },
        body: JSON.stringify({
          action: 'invalid-action'
        })
      })

      const response = await adminPost(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toContain('Invalid action')
    })

    it('should handle GET request for stats', async () => {
      const mockStats = {
        totalCleanups: 5,
        totalSessionsDeleted: 25,
        totalS3ObjectsDeleted: 25,
        lastCleanup: new Date()
      }
      GDPRCleanupService.getCleanupStats.mockResolvedValue(mockStats)

      const request = new NextRequest('http://localhost/api/admin/cleanup?days=14', {
        method: 'GET',
        headers: {
          'authorization': 'Bearer test-admin-key'
        }
      })

      const response = await adminGet(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.days).toBe(14)
      expect(data.stats).toEqual(mockStats)
    })
  })

  describe('/api/cron/gdpr-cleanup', () => {
    it('should require cron secret', async () => {
      const request = new NextRequest('http://localhost/api/cron/gdpr-cleanup', {
        method: 'GET'
      })

      const response = await cronGet(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })

    it('should execute cleanup with valid cron secret', async () => {
      const mockResult = {
        deletedSessions: 10,
        deletedS3Objects: 10,
        errors: []
      }
      GDPRCleanupService.executeCleanup.mockResolvedValue(mockResult)

      const request = new NextRequest('http://localhost/api/cron/gdpr-cleanup', {
        method: 'GET',
        headers: {
          'authorization': 'Bearer test-cron-secret'
        }
      })

      const response = await cronGet(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.result.deletedSessions).toBe(10)
      expect(data.result.deletedS3Objects).toBe(10)
      expect(GDPRCleanupService.executeCleanup).toHaveBeenCalledWith({
        dryRun: false,
        maxAge: 24,
        batchSize: 200
      })
    })

    it('should handle cleanup errors', async () => {
      GDPRCleanupService.executeCleanup.mockRejectedValue(new Error('Cleanup failed'))

      const request = new NextRequest('http://localhost/api/cron/gdpr-cleanup', {
        method: 'GET',
        headers: {
          'authorization': 'Bearer test-cron-secret'
        }
      })

      const response = await cronGet(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Cleanup failed')
    })

    it('should handle missing cron secret configuration', async () => {
      delete process.env.CRON_SECRET

      const request = new NextRequest('http://localhost/api/cron/gdpr-cleanup', {
        method: 'GET',
        headers: {
          'authorization': 'Bearer test-cron-secret'
        }
      })

      const response = await cronGet(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Cron secret not configured')
    })
  })
})