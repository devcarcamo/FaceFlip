// Tests for N8N health check endpoint
import { GET, POST } from '@/app/api/health/n8n/route'
import { NextRequest } from 'next/server'

// Mock fetch globally
global.fetch = jest.fn()

describe('/api/health/n8n', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.clearAllTimers()
    jest.useFakeTimers()
    
    // Set test environment
    process.env.N8N_WEBHOOK_URL = 'http://test-n8n.com/webhook/test'
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('GET /api/health/n8n', () => {
    it('should return healthy status when N8N responds correctly', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 405, // Method Not Allowed is expected for HEAD request
        statusText: 'Method Not Allowed'
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.status).toBe('healthy')
      expect(data.details.canConnect).toBe(true)
      expect(data.details.responseCode).toBe(405)
      expect(data.responseTime).toBeGreaterThan(0)
      expect(data.n8nUrl).toBe('http://test-n8n.com/webhook/***')
    })

    it('should return degraded status for slow responses', async () => {
      ;(fetch as jest.Mock).mockImplementation(() => 
        new Promise(resolve => {
          setTimeout(() => {
            resolve({
              status: 200,
              statusText: 'OK'
            })
          }, 6000) // 6 second delay
        })
      )

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      const responsePromise = GET(request)
      
      // Fast-forward time to simulate slow response
      jest.advanceTimersByTime(6000)
      
      const response = await responsePromise
      const data = await response.json()

      expect(data.status).toBe('degraded')
      expect(data.responseTime).toBeGreaterThanOrEqual(6000)
    })

    it('should return unhealthy status for server errors', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 500,
        statusText: 'Internal Server Error'
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(503)
      expect(data.status).toBe('unhealthy')
      expect(data.error).toContain('Server error: 500')
      expect(data.details.canConnect).toBe(true)
      expect(data.details.responseCode).toBe(500)
    })

    it('should handle connection refused errors', async () => {
      const connectionError = new Error('connect ECONNREFUSED')
      ;(fetch as jest.Mock).mockRejectedValueOnce(connectionError)

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(503)
      expect(data.status).toBe('unhealthy')
      expect(data.error).toContain('Connection refused')
      expect(data.details.canConnect).toBe(false)
    })

    it('should handle DNS resolution errors', async () => {
      const dnsError = new Error('getaddrinfo ENOTFOUND')
      ;(fetch as jest.Mock).mockRejectedValueOnce(dnsError)

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(503)
      expect(data.status).toBe('unhealthy')
      expect(data.error).toContain('DNS resolution failed')
    })

    it('should handle timeout errors', async () => {
      const timeoutError = new Error('Request timeout')
      timeoutError.name = 'AbortError'
      ;(fetch as jest.Mock).mockRejectedValueOnce(timeoutError)

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(503)
      expect(data.status).toBe('unhealthy')
      expect(data.error).toContain('Request timeout')
    })

    it('should use default URL when env var is not set', async () => {
      delete process.env.N8N_WEBHOOK_URL

      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 200,
        statusText: 'OK'
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      await GET(request)

      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:5678/webhook/faceflip-generate/110bb724-cd3c-4dde-bdfe-9cb2a0f50d0b',
        expect.objectContaining({
          method: 'HEAD'
        })
      )
    })

    it('should include proper headers in health check request', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 200,
        statusText: 'OK'
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      await GET(request)

      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          method: 'HEAD',
          headers: expect.objectContaining({
            'User-Agent': 'FaceFlip-HealthCheck/1.0'
          })
        })
      )
    })
  })

  describe('POST /api/health/n8n', () => {
    it('should return basic health check when includeTestRequest is false', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 200,
        statusText: 'OK'
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n', {
        method: 'POST',
        body: JSON.stringify({ includeTestRequest: false })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(data.status).toBe('healthy')
      expect(data.testRequest).toBeUndefined()
      expect(fetch).toHaveBeenCalledTimes(1)
    })

    it('should perform test request when includeTestRequest is true and basic health is OK', async () => {
      // Mock basic health check (HEAD request)
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 200,
        statusText: 'OK'
      })

      // Mock test request (POST request)
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK'
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n', {
        method: 'POST',
        body: JSON.stringify({ includeTestRequest: true })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(data.status).toBe('healthy')
      expect(data.testRequest).toBeDefined()
      expect(data.testRequest.attempted).toBe(true)
      expect(data.testRequest.successful).toBe(true)
      expect(data.testRequest.statusCode).toBe(200)
      expect(fetch).toHaveBeenCalledTimes(2)

      // Verify test request was made with correct parameters
      expect(fetch).toHaveBeenNthCalledWith(2,
        'http://test-n8n.com/webhook/test',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'User-Agent': 'FaceFlip-HealthCheck/1.0'
          }),
          body: JSON.stringify({
            uid: 'health-check-test',
            sex: 'unspecified',
            season: 'current',
            test: true
          })
        })
      )
    })

    it('should not perform test request when basic health is unhealthy', async () => {
      const connectionError = new Error('connect ECONNREFUSED')
      ;(fetch as jest.Mock).mockRejectedValueOnce(connectionError)

      const request = new NextRequest('http://localhost:3000/api/health/n8n', {
        method: 'POST',
        body: JSON.stringify({ includeTestRequest: true })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(data.status).toBe('unhealthy')
      expect(data.testRequest).toBeUndefined()
      expect(fetch).toHaveBeenCalledTimes(1) // Only basic health check
    })

    it('should handle test request failures gracefully', async () => {
      // Basic health check succeeds
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 200,
        statusText: 'OK'
      })

      // Test request fails
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request'
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n', {
        method: 'POST',
        body: JSON.stringify({ includeTestRequest: true })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(data.status).toBe('degraded')
      expect(data.error).toContain('Test request failed: 400')
      expect(data.testRequest.attempted).toBe(true)
      expect(data.testRequest.successful).toBe(false)
      expect(data.testRequest.statusCode).toBe(400)
    })

    it('should handle test request network errors', async () => {
      // Basic health check succeeds
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 200,
        statusText: 'OK'
      })

      // Test request throws network error
      const networkError = new Error('Network error')
      ;(fetch as jest.Mock).mockRejectedValueOnce(networkError)

      const request = new NextRequest('http://localhost:3000/api/health/n8n', {
        method: 'POST',
        body: JSON.stringify({ includeTestRequest: true })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(data.status).toBe('degraded')
      expect(data.testRequest.attempted).toBe(true)
      expect(data.testRequest.successful).toBe(false)
      expect(data.testRequest.error).toBe('Network error')
    })

    it('should handle malformed request body', async () => {
      const request = new NextRequest('http://localhost:3000/api/health/n8n', {
        method: 'POST',
        body: 'invalid json'
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(503)
      expect(data.status).toBe('unhealthy')
      expect(data.error).toContain('Detailed health check failed')
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      // Mock fetch to throw an unexpected error
      ;(fetch as jest.Mock).mockImplementation(() => {
        throw new Error('Unexpected error')
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(503)
      expect(data.status).toBe('unhealthy')
      expect(data.error).toContain('Health check failed')
    })

    it('should include timestamp in all responses', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        status: 200,
        statusText: 'OK'
      })

      const request = new NextRequest('http://localhost:3000/api/health/n8n')
      const response = await GET(request)
      const data = await response.json()

      expect(data.timestamp).toBeDefined()
      expect(new Date(data.timestamp)).toBeInstanceOf(Date)
    })
  })
})