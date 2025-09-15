import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { NextRequest } from 'next/server'
import { POST as exportPost, GET as exportGet } from '@/app/api/privacy/export/route'
import { POST as deletePost } from '@/app/api/privacy/delete/route'

// Mock the privacy service
jest.mock('@/lib/privacy-service', () => ({
  PrivacyService: {
    exportUserData: jest.fn(),
    getUserPrivacyInfo: jest.fn(),
    deleteUserData: jest.fn()
  }
}))

const { PrivacyService } = require('@/lib/privacy-service')

describe('Privacy API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('/api/privacy/export POST', () => {
    it('should export user data successfully', async () => {
      const mockExportData = {
        user: {
          id: 'user123',
          email: 'test@example.com',
          name: 'Test User',
          createdAt: new Date(),
          isPro: false
        },
        sessions: [],
        likes: [],
        affiliateClicks: [],
        conversions: []
      }

      PrivacyService.exportUserData.mockResolvedValue(mockExportData)

      const request = new NextRequest('http://localhost/api/privacy/export', {
        method: 'POST',
        body: JSON.stringify({ userId: 'user123' })
      })

      const response = await exportPost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.data).toEqual(mockExportData)
      expect(data.exportedAt).toBeDefined()
      expect(PrivacyService.exportUserData).toHaveBeenCalledWith('user123')
    })

    it('should return 400 when userId is missing', async () => {
      const request = new NextRequest('http://localhost/api/privacy/export', {
        method: 'POST',
        body: JSON.stringify({})
      })

      const response = await exportPost(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('userId is required')
    })

    it('should return 404 when user not found', async () => {
      PrivacyService.exportUserData.mockResolvedValue(null)

      const request = new NextRequest('http://localhost/api/privacy/export', {
        method: 'POST',
        body: JSON.stringify({ userId: 'nonexistent' })
      })

      const response = await exportPost(request)
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('User not found')
    })

    it('should handle service errors', async () => {
      PrivacyService.exportUserData.mockRejectedValue(new Error('Database error'))

      const request = new NextRequest('http://localhost/api/privacy/export', {
        method: 'POST',
        body: JSON.stringify({ userId: 'user123' })
      })

      const response = await exportPost(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Failed to export user data')
    })
  })

  describe('/api/privacy/export GET', () => {
    it('should return privacy info successfully', async () => {
      const mockPrivacyInfo = {
        dataRetentionDays: 1,
        totalSessions: 5,
        totalLikes: 10,
        totalClicks: 3,
        canRequestDeletion: true
      }

      PrivacyService.getUserPrivacyInfo.mockResolvedValue(mockPrivacyInfo)

      const request = new NextRequest('http://localhost/api/privacy/export?userId=user123', {
        method: 'GET'
      })

      const response = await exportGet(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.userId).toBe('user123')
      expect(data.privacyInfo).toEqual(mockPrivacyInfo)
    })

    it('should return 400 when userId parameter is missing', async () => {
      const request = new NextRequest('http://localhost/api/privacy/export', {
        method: 'GET'
      })

      const response = await exportGet(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('userId parameter is required')
    })

    it('should return 404 when user not found', async () => {
      PrivacyService.getUserPrivacyInfo.mockResolvedValue(null)

      const request = new NextRequest('http://localhost/api/privacy/export?userId=nonexistent', {
        method: 'GET'
      })

      const response = await exportGet(request)
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('User not found')
    })
  })

  describe('/api/privacy/delete POST', () => {
    it('should delete user data successfully', async () => {
      const mockDeletionResult = {
        success: true,
        deletedData: {
          sessions: 2,
          likes: 5,
          affiliateClicks: 3,
          conversions: 1,
          s3Objects: 2
        },
        errors: []
      }

      PrivacyService.deleteUserData.mockResolvedValue(mockDeletionResult)

      const request = new NextRequest('http://localhost/api/privacy/delete', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'user123',
          confirmDeletion: true
        })
      })

      const response = await deletePost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.message).toBe('User data has been permanently deleted')
      expect(data.deletedData).toEqual(mockDeletionResult.deletedData)
      expect(data.deletedAt).toBeDefined()
      expect(PrivacyService.deleteUserData).toHaveBeenCalledWith('user123')
    })

    it('should return 400 when userId is missing', async () => {
      const request = new NextRequest('http://localhost/api/privacy/delete', {
        method: 'POST',
        body: JSON.stringify({ confirmDeletion: true })
      })

      const response = await deletePost(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('userId is required')
    })

    it('should return 400 when confirmDeletion is false', async () => {
      const request = new NextRequest('http://localhost/api/privacy/delete', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'user123',
          confirmDeletion: false
        })
      })

      const response = await deletePost(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('confirmDeletion must be true to proceed with data deletion')
    })

    it('should handle deletion failures', async () => {
      const mockDeletionResult = {
        success: false,
        deletedData: {
          sessions: 0,
          likes: 0,
          affiliateClicks: 0,
          conversions: 0,
          s3Objects: 0
        },
        errors: ['S3 deletion failed', 'Database error']
      }

      PrivacyService.deleteUserData.mockResolvedValue(mockDeletionResult)

      const request = new NextRequest('http://localhost/api/privacy/delete', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'user123',
          confirmDeletion: true
        })
      })

      const response = await deletePost(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Failed to delete user data')
      expect(data.details).toEqual(['S3 deletion failed', 'Database error'])
    })

    it('should handle deletion with warnings', async () => {
      const mockDeletionResult = {
        success: true,
        deletedData: {
          sessions: 2,
          likes: 5,
          affiliateClicks: 3,
          conversions: 1,
          s3Objects: 1 // Less than sessions, indicating some S3 errors
        },
        errors: ['Some S3 objects could not be deleted']
      }

      PrivacyService.deleteUserData.mockResolvedValue(mockDeletionResult)

      const request = new NextRequest('http://localhost/api/privacy/delete', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'user123',
          confirmDeletion: true
        })
      })

      const response = await deletePost(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.warnings).toEqual(['Some S3 objects could not be deleted'])
    })

    it('should handle service errors', async () => {
      PrivacyService.deleteUserData.mockRejectedValue(new Error('Service unavailable'))

      const request = new NextRequest('http://localhost/api/privacy/delete', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'user123',
          confirmDeletion: true
        })
      })

      const response = await deletePost(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Failed to process deletion request')
    })
  })
})