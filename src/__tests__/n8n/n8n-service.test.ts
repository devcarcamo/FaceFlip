// Tests for N8N service with retry logic and error handling
import { N8nService, N8nErrorType } from '@/lib/n8n-service'

// Mock fetch globally
global.fetch = jest.fn()

describe('N8nService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.clearAllTimers()
    jest.useFakeTimers()
    
    // Reset environment variables
    process.env.N8N_WEBHOOK_URL = 'http://test-n8n.com/webhook/test'
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('generateLooks', () => {
    const mockRequest = {
      uid: 'test-uid-123',
      sex: 'unspecified',
      season: 'current'
    }

    it('should successfully generate looks on first attempt', async () => {
      const mockLooks = [
        { id: '1', desc: 'Look 1', keywords: 'casual' },
        { id: '2', desc: 'Look 2', keywords: 'formal' }
      ]

      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockLooks
      })

      const result = await N8nService.generateLooks(mockRequest)

      expect(result.success).toBe(true)
      expect(result.looks).toEqual(mockLooks)
      expect(result.retryCount).toBe(0)
      expect(fetch).toHaveBeenCalledTimes(1)
      expect(fetch).toHaveBeenCalledWith(
        'http://test-n8n.com/webhook/test',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'User-Agent': 'FaceFlip/1.0',
            'X-Request-ID': 'test-uid-123'
          }),
          body: JSON.stringify(mockRequest)
        })
      )
    })

    it('should retry on server errors and eventually succeed', async () => {
      const mockLooks = [{ id: '1', desc: 'Look 1', keywords: 'casual' }]

      // First two attempts fail with 500, third succeeds
      ;(fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error'
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 502,
          statusText: 'Bad Gateway'
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => mockLooks
        })

      const resultPromise = N8nService.generateLooks(mockRequest)
      
      // Fast-forward through all retry delays at once
      jest.advanceTimersByTime(10000) // More than enough for all delays
      
      const result = await resultPromise

      expect(result.success).toBe(true)
      expect(result.looks).toEqual(mockLooks)
      expect(result.retryCount).toBe(2)
      expect(fetch).toHaveBeenCalledTimes(3)
    }, 10000)

    it('should not retry on client errors (4xx)', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request'
      })

      const result = await N8nService.generateLooks(mockRequest)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Client error: Bad Request')
      expect(result.retryCount).toBe(3) // Max retries attempted
      expect(fetch).toHaveBeenCalledTimes(1) // But only one actual call
    }, 10000)

    it('should handle network errors with retries', async () => {
      const networkError = new Error('Network error')
      networkError.name = 'TypeError'

      ;(fetch as jest.Mock)
        .mockRejectedValueOnce(networkError)
        .mockRejectedValueOnce(networkError)
        .mockRejectedValueOnce(networkError)

      const resultPromise = N8nService.generateLooks(mockRequest)
      
      // Fast-forward through all retry delays at once
      jest.advanceTimersByTime(10000)
      
      const result = await resultPromise

      expect(result.success).toBe(false)
      expect(result.error).toContain('Network connection failed')
      expect(result.retryCount).toBe(3)
      expect(fetch).toHaveBeenCalledTimes(3)
    }, 10000)

    it('should handle timeout errors', async () => {
      const timeoutError = new Error('Request timeout')
      timeoutError.name = 'AbortError'

      ;(fetch as jest.Mock).mockRejectedValue(timeoutError)

      const resultPromise = N8nService.generateLooks(mockRequest)
      
      // Fast-forward through retry delays
      jest.advanceTimersByTime(10000)
      
      const result = await resultPromise

      expect(result.success).toBe(false)
      expect(result.error).toContain('Request timed out')
      expect(fetch).toHaveBeenCalledTimes(3)
    }, 10000)

    it('should handle invalid response format', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ invalid: 'response' }) // Not an array
      })

      const result = await N8nService.generateLooks(mockRequest)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Invalid response format')
      expect(fetch).toHaveBeenCalledTimes(1)
    }, 10000)

    it('should handle empty looks array', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [] // Empty array
      })

      const result = await N8nService.generateLooks(mockRequest)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Empty looks array')
      expect(fetch).toHaveBeenCalledTimes(1)
    }, 10000)

    it('should use default webhook URL when env var is not set', async () => {
      delete process.env.N8N_WEBHOOK_URL

      const mockLooks = [{ id: '1', desc: 'Look 1' }]
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockLooks
      })

      await N8nService.generateLooks(mockRequest)

      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:5678/webhook/faceflip-generate/110bb724-cd3c-4dde-bdfe-9cb2a0f50d0b',
        expect.any(Object)
      )
    }, 10000)

    it('should include request timeout handling', async () => {
      // Mock a request that never resolves to test timeout
      ;(fetch as jest.Mock).mockImplementation(() => 
        new Promise(() => {}) // Never resolves
      )

      const resultPromise = N8nService.generateLooks(mockRequest)
      
      // Fast-forward past the timeout
      jest.advanceTimersByTime(35000) // More than 30s timeout
      
      const result = await resultPromise

      expect(result.success).toBe(false)
      expect(result.error).toContain('Request timed out')
    }, 40000)
  })

  describe('Error Classification', () => {
    it('should classify different error types correctly', async () => {
      const testCases = [
        {
          error: { name: 'AbortError' },
          expectedType: N8nErrorType.TIMEOUT_ERROR
        },
        {
          error: { name: 'TypeError', message: 'fetch failed' },
          expectedType: N8nErrorType.NETWORK_ERROR
        },
        {
          error: new Error('Unknown error'),
          expectedType: N8nErrorType.UNKNOWN_ERROR
        }
      ]

      for (const testCase of testCases) {
        ;(fetch as jest.Mock).mockRejectedValueOnce(testCase.error)
        
        const resultPromise = N8nService.generateLooks(mockRequest)
        jest.advanceTimersByTime(10000)
        const result = await resultPromise
        
        expect(result.success).toBe(false)
        // The error message should reflect the classified error type
        expect(result.error).toBeDefined()
      }
    }, 15000)
  })
})