// N8N Service with retry logic and error handling
import { v4 as uuidv4 } from 'uuid'
import { LookCacheService, type CachedLook } from './look-cache'
import { OpenAIValidator, type ValidatedLook } from './openai-validator'

export interface N8nRequest {
  uid: string
  sex?: string
  season?: string
}

export interface N8nLook {
  id?: string
  desc?: string
  description?: string
  keywords?: string
  tags?: string
  commission?: string | number
  imageUrl?: string
  image?: string
  affiliateUrl?: string
  url?: string
}

export interface N8nResponse {
  success: boolean
  looks?: N8nLook[]
  error?: string
  retryCount?: number
  fallbackUsed?: boolean
  cacheUsed?: boolean
  validationWarnings?: string[]
}

export enum N8nErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  INVALID_RESPONSE = 'INVALID_RESPONSE',
  SERVER_ERROR = 'SERVER_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

export interface N8nError {
  type: N8nErrorType
  message: string
  statusCode?: number
  originalError?: any
}

class N8nLogger {
  private static logLevel = process.env.NODE_ENV === 'development' ? 'debug' : 'info'

  static debug(message: string, data?: any) {
    if (this.logLevel === 'debug') {
      console.log(`[N8N-DEBUG] ${new Date().toISOString()} - ${message}`, data || '')
    }
  }

  static info(message: string, data?: any) {
    console.log(`[N8N-INFO] ${new Date().toISOString()} - ${message}`, data || '')
  }

  static warn(message: string, data?: any) {
    console.warn(`[N8N-WARN] ${new Date().toISOString()} - ${message}`, data || '')
  }

  static error(message: string, error?: any) {
    console.error(`[N8N-ERROR] ${new Date().toISOString()} - ${message}`, error || '')
  }
}

export class N8nService {
  private static readonly DEFAULT_TIMEOUT = 30000 // 30 seconds
  private static readonly MAX_RETRIES = 3
  private static readonly RETRY_DELAYS = [1000, 2000, 4000] // Progressive backoff

  private static getWebhookUrl(): string {
    const url = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/faceflip-generate/110bb724-cd3c-4dde-bdfe-9cb2a0f50d0b'
    N8nLogger.debug('Using N8N webhook URL', { url: url.replace(/\/[^\/]+$/, '/***') })
    return url
  }

  private static async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  private static classifyError(error: any, response?: Response): N8nError {
    if (error.name === 'AbortError' || error.message?.includes('timeout')) {
      return {
        type: N8nErrorType.TIMEOUT_ERROR,
        message: 'Request timed out',
        originalError: error
      }
    }

    if (error.name === 'TypeError' && error.message?.includes('fetch')) {
      return {
        type: N8nErrorType.NETWORK_ERROR,
        message: 'Network connection failed',
        originalError: error
      }
    }

    if (response) {
      const statusCode = response.status
      if (statusCode >= 500) {
        return {
          type: N8nErrorType.SERVER_ERROR,
          message: `Server error: ${response.statusText}`,
          statusCode,
          originalError: error
        }
      }
      
      if (statusCode >= 400) {
        return {
          type: N8nErrorType.INVALID_RESPONSE,
          message: `Client error: ${response.statusText}`,
          statusCode,
          originalError: error
        }
      }
    }

    return {
      type: N8nErrorType.UNKNOWN_ERROR,
      message: error.message || 'Unknown error occurred',
      originalError: error
    }
  }

  private static async makeRequest(request: N8nRequest, timeout: number = this.DEFAULT_TIMEOUT): Promise<Response> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    try {
      const response = await fetch(this.getWebhookUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'FaceFlip/1.0',
          'X-Request-ID': request.uid
        },
        body: JSON.stringify(request),
        signal: controller.signal
      })

      clearTimeout(timeoutId)
      return response
    } catch (error) {
      clearTimeout(timeoutId)
      throw error
    }
  }

  static async generateLooks(request: N8nRequest): Promise<N8nResponse> {
    N8nLogger.info('Starting look generation', { uid: request.uid, sex: request.sex, season: request.season })

    // Check cache first
    const cachedLooks = await LookCacheService.getCachedLooks({
      sex: request.sex,
      season: request.season
    })

    if (cachedLooks && cachedLooks.length > 0) {
      N8nLogger.info('Using cached looks', { uid: request.uid, count: cachedLooks.length })
      return {
        success: true,
        looks: cachedLooks,
        retryCount: 0,
        cacheUsed: true
      }
    }

    let lastError: N8nError | null = null
    
    for (let attempt = 0; attempt < this.MAX_RETRIES; attempt++) {
      try {
        N8nLogger.debug(`Attempt ${attempt + 1}/${this.MAX_RETRIES}`, { uid: request.uid })

        // Add delay for retries (except first attempt)
        if (attempt > 0) {
          const delay = this.RETRY_DELAYS[attempt - 1] || 4000
          N8nLogger.debug(`Waiting ${delay}ms before retry`, { uid: request.uid, attempt })
          await this.delay(delay)
        }

        const response = await this.makeRequest(request)

        if (!response.ok) {
          const error = this.classifyError(new Error(`HTTP ${response.status}`), response)
          N8nLogger.warn(`Request failed with status ${response.status}`, { 
            uid: request.uid, 
            attempt: attempt + 1,
            error: error.message 
          })
          
          lastError = error
          
          // Don't retry on client errors (4xx)
          if (response.status >= 400 && response.status < 500) {
            break
          }
          
          continue
        }

        const looks = await response.json()
        N8nLogger.debug('Received response from N8N', { uid: request.uid, looksCount: looks?.length })

        // Validate response with OpenAI validator
        const validation = OpenAIValidator.validateLooksResponse(looks)
        
        if (!validation.isValid || validation.validLooks.length === 0) {
          const error = this.classifyError(new Error(`Invalid response: ${validation.errors.join(', ')}`))
          N8nLogger.error('Response validation failed', { 
            uid: request.uid, 
            errors: validation.errors,
            warnings: validation.warnings 
          })
          lastError = error
          continue
        }

        // Log validation warnings if any
        if (validation.warnings.length > 0) {
          N8nLogger.warn('Response validation warnings', { 
            uid: request.uid, 
            warnings: validation.warnings 
          })
        }

        N8nLogger.info('Successfully generated and validated looks', { 
          uid: request.uid, 
          originalCount: validation.originalCount,
          validCount: validation.validCount,
          attempts: attempt + 1 
        })

        // Cache the validated looks for future use
        const cacheSuccess = await LookCacheService.cacheLooks(validation.validLooks, {
          sex: request.sex,
          season: request.season
        })

        if (cacheSuccess) {
          N8nLogger.debug('Cached validated looks', { uid: request.uid, count: validation.validCount })
        }

        return {
          success: true,
          looks: validation.validLooks,
          retryCount: attempt,
          validationWarnings: validation.warnings.length > 0 ? validation.warnings : undefined
        }

      } catch (error) {
        const classifiedError = this.classifyError(error)
        N8nLogger.error(`Attempt ${attempt + 1} failed`, { 
          uid: request.uid, 
          error: classifiedError.message,
          type: classifiedError.type 
        })
        
        lastError = classifiedError
        
        // Don't retry on certain error types
        if (classifiedError.type === N8nErrorType.INVALID_RESPONSE) {
          break
        }
      }
    }

    N8nLogger.error('All retry attempts failed', { 
      uid: request.uid, 
      finalError: lastError?.message,
      errorType: lastError?.type 
    })

    return {
      success: false,
      error: lastError?.message || 'Unknown error',
      retryCount: this.MAX_RETRIES
    }
  }
}