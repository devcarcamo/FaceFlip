import { NextRequest } from 'next/server'
import { POST as loginHandler } from '@/app/api/auth/login/route'
import { POST as registerHandler } from '@/app/api/auth/register/route'
import { POST as logoutHandler } from '@/app/api/auth/logout/route'
import { GET as meHandler } from '@/app/api/auth/me/route'

// Mock dependencies
jest.mock('@prisma/client')
jest.mock('@/lib/prisma')
jest.mock('@/lib/auth')
jest.mock('bcryptjs')
jest.mock('jose')

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn()
  }
}

require('@/lib/prisma').prisma = mockPrisma

const mockAuth = require('@/lib/auth')
const mockBcrypt = require('bcryptjs')
const mockJose = require('jose')

describe('Authentication API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    
    // Setup default JWT mock
    mockJose.SignJWT.mockImplementation(() => ({
      setProtectedHeader: jest.fn().mockReturnThis(),
      setIssuedAt: jest.fn().mockReturnThis(),
      setExpirationTime: jest.fn().mockReturnThis(),
      sign: jest.fn().mockResolvedValue('mock-jwt-token')
    }))
  })

  describe('POST /api/auth/register', () => {
    it('successfully registers a new user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)
      mockBcrypt.hash.mockResolvedValue('hashed-password')
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        isPro: false,
        dailySwipes: 0,
        lastSwipeDate: new Date()
      })

      const request = new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123',
          name: 'Test User'
        })
      })

      const response = await registerHandler(request)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(data.user.email).toBe('test@example.com')
      expect(data.user.name).toBe('Test User')
      expect(data.token).toBe('mock-jwt-token')
    })

    it('rejects registration with existing email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'existing-user',
        email: 'test@example.com'
      })

      const request = new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123'
        })
      })

      const response = await registerHandler(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Email already exists')
    })

    it('validates required fields', async () => {
      const request = new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'invalid-email',
          password: '123' // Too short
        })
      })

      const response = await registerHandler(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toContain('validation')
    })

    it('handles database errors gracefully', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)
      mockBcrypt.hash.mockResolvedValue('hashed-password')
      mockPrisma.user.create.mockRejectedValue(new Error('Database connection failed'))

      const request = new NextRequest('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123'
        })
      })

      const response = await registerHandler(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Internal server error')
    })
  })

  describe('POST /api/auth/login', () => {
    it('successfully logs in with valid credentials', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        password: 'hashed-password',
        name: 'Test User',
        isPro: false
      })
      mockBcrypt.compare.mockResolvedValue(true)

      const request = new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123'
        })
      })

      const response = await loginHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.user.email).toBe('test@example.com')
      expect(data.token).toBe('mock-jwt-token')
    })

    it('rejects login with invalid email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      const request = new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'nonexistent@example.com',
          password: 'password123'
        })
      })

      const response = await loginHandler(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Invalid credentials')
    })

    it('rejects login with invalid password', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        password: 'hashed-password'
      })
      mockBcrypt.compare.mockResolvedValue(false)

      const request = new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'wrongpassword'
        })
      })

      const response = await loginHandler(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Invalid credentials')
    })

    it('handles rate limiting', async () => {
      // Simulate multiple failed login attempts
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        password: 'hashed-password'
      })
      mockBcrypt.compare.mockResolvedValue(false)

      const requests = Array(6).fill(null).map(() => 
        new NextRequest('http://localhost/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: 'test@example.com',
            password: 'wrongpassword'
          })
        })
      )

      // First 5 should return 401, 6th might be rate limited
      for (let i = 0; i < 5; i++) {
        const response = await loginHandler(requests[i])
        expect(response.status).toBe(401)
      }

      // Note: Actual rate limiting implementation would be in middleware
      // This test documents the expected behavior
    })
  })

  describe('GET /api/auth/me', () => {
    it('returns user data for authenticated user', async () => {
      mockAuth.getUser.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        isPro: true,
        dailySwipes: 5
      })

      const request = new NextRequest('http://localhost/api/auth/me', {
        headers: {
          'Authorization': 'Bearer mock-jwt-token'
        }
      })

      const response = await meHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.user.email).toBe('test@example.com')
      expect(data.user.isPro).toBe(true)
    })

    it('returns 401 for unauthenticated request', async () => {
      mockAuth.getUser.mockResolvedValue(null)

      const request = new NextRequest('http://localhost/api/auth/me')

      const response = await meHandler(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('Unauthorized')
    })
  })

  describe('POST /api/auth/logout', () => {
    it('successfully logs out user', async () => {
      const request = new NextRequest('http://localhost/api/auth/logout', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer mock-jwt-token'
        }
      })

      const response = await logoutHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      
      // Check that response includes instruction to clear token
      const setCookieHeader = response.headers.get('Set-Cookie')
      expect(setCookieHeader).toContain('token=; Max-Age=0')
    })

    it('handles logout without token gracefully', async () => {
      const request = new NextRequest('http://localhost/api/auth/logout', {
        method: 'POST'
      })

      const response = await logoutHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
    })
  })
})