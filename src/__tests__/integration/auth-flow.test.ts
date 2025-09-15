import { NextRequest } from 'next/server'
import { POST as loginHandler } from '@/app/api/auth/login/route'
import { POST as registerHandler } from '@/app/api/auth/register/route'
import { POST as migrateHandler } from '@/app/api/auth/migrate-session/route'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

// Mock Prisma
jest.mock('@prisma/client')
const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn()
  },
  session: {
    findMany: jest.fn(),
    updateMany: jest.fn()
  },
  look: {
    updateMany: jest.fn()
  },
  swipe: {
    updateMany: jest.fn()
  }
}

jest.mock('@/lib/prisma', () => ({
  prisma: mockPrisma
}))

// Mock bcrypt
jest.mock('bcryptjs')
const mockBcrypt = bcrypt as jest.Mocked<typeof bcrypt>

// Mock JWT
jest.mock('jose', () => ({
  SignJWT: jest.fn().mockImplementation(() => ({
    setProtectedHeader: jest.fn().mockReturnThis(),
    setIssuedAt: jest.fn().mockReturnThis(),
    setExpirationTime: jest.fn().mockReturnThis(),
    sign: jest.fn().mockResolvedValue('mock-jwt-token')
  }))
}))

describe('Authentication Flow Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('User Registration', () => {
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
      expect(mockBcrypt.hash).toHaveBeenCalledWith('password123', 12)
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
  })

  describe('User Login', () => {
    it('successfully logs in with valid credentials', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        password: 'hashed-password',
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
      expect(mockBcrypt.compare).toHaveBeenCalledWith('password123', 'hashed-password')
    })

    it('rejects login with invalid credentials', async () => {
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
  })

  describe('Session Migration', () => {
    it('successfully migrates anonymous session data to user account', async () => {
      const sessionId = 'anonymous-session-123'
      const userId = 'user-1'

      mockPrisma.session.findMany.mockResolvedValue([
        { id: 'session-1', sessionId, data: { someData: 'value' } }
      ])
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 })
      mockPrisma.look.updateMany.mockResolvedValue({ count: 5 })
      mockPrisma.swipe.updateMany.mockResolvedValue({ count: 10 })

      const request = new NextRequest('http://localhost/api/auth/migrate-session', {
        method: 'POST',
        body: JSON.stringify({
          sessionId,
          userId
        })
      })

      const response = await migrateHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith({
        where: { sessionId },
        data: { userId }
      })
      expect(mockPrisma.look.updateMany).toHaveBeenCalledWith({
        where: { sessionId },
        data: { userId }
      })
      expect(mockPrisma.swipe.updateMany).toHaveBeenCalledWith({
        where: { sessionId },
        data: { userId }
      })
    })

    it('handles migration when no session data exists', async () => {
      mockPrisma.session.findMany.mockResolvedValue([])
      mockPrisma.session.updateMany.mockResolvedValue({ count: 0 })
      mockPrisma.look.updateMany.mockResolvedValue({ count: 0 })
      mockPrisma.swipe.updateMany.mockResolvedValue({ count: 0 })

      const request = new NextRequest('http://localhost/api/auth/migrate-session', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'non-existent-session',
          userId: 'user-1'
        })
      })

      const response = await migrateHandler(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.migratedItems).toBe(0)
    })
  })
})