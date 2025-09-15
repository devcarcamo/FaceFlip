// Health check endpoint for N8N service
import { NextRequest, NextResponse } from 'next/server'

interface HealthCheckResult {
  status: 'healthy' | 'unhealthy' | 'degraded'
  timestamp: string
  responseTime: number
  n8nUrl: string
  error?: string
  details?: {
    canConnect: boolean
    responseCode?: number
    responseTime: number
  }
}

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/faceflip-generate/110bb724-cd3c-4dde-bdfe-9cb2a0f50d0b'
    
    // Create a simple health check request
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 second timeout
    
    let healthResult: HealthCheckResult = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      responseTime: 0,
      n8nUrl: n8nWebhookUrl.replace(/\/[^\/]+$/, '/***'), // Hide webhook ID
      details: {
        canConnect: false,
        responseTime: 0
      }
    }
    
    try {
      // Try to make a HEAD request first (less intrusive)
      const response = await fetch(n8nWebhookUrl, {
        method: 'HEAD',
        headers: {
          'User-Agent': 'FaceFlip-HealthCheck/1.0'
        },
        signal: controller.signal
      })
      
      clearTimeout(timeoutId)
      const responseTime = Date.now() - startTime
      
      healthResult.responseTime = responseTime
      healthResult.details.responseTime = responseTime
      healthResult.details.canConnect = true
      healthResult.details.responseCode = response.status
      
      // Determine health status based on response
      if (response.status === 200 || response.status === 405) {
        // 405 Method Not Allowed is expected for HEAD on webhook
        healthResult.status = responseTime < 5000 ? 'healthy' : 'degraded'
      } else if (response.status >= 500) {
        healthResult.status = 'unhealthy'
        healthResult.error = `Server error: ${response.status} ${response.statusText}`
      } else {
        healthResult.status = 'degraded'
        healthResult.error = `Unexpected response: ${response.status} ${response.statusText}`
      }
      
    } catch (fetchError: any) {
      clearTimeout(timeoutId)
      const responseTime = Date.now() - startTime
      
      healthResult.responseTime = responseTime
      healthResult.details.responseTime = responseTime
      
      if (fetchError.name === 'AbortError') {
        healthResult.error = 'Request timeout (>10s)'
        healthResult.status = 'unhealthy'
      } else if (fetchError.message?.includes('ECONNREFUSED')) {
        healthResult.error = 'Connection refused - N8N may be down'
        healthResult.status = 'unhealthy'
      } else if (fetchError.message?.includes('ENOTFOUND')) {
        healthResult.error = 'DNS resolution failed - Invalid N8N URL'
        healthResult.status = 'unhealthy'
      } else {
        healthResult.error = `Network error: ${fetchError.message}`
        healthResult.status = 'unhealthy'
      }
    }
    
    // Log health check result
    const logLevel = healthResult.status === 'healthy' ? 'info' : 'warn'
    console[logLevel](`[N8N-HEALTH] Status: ${healthResult.status}, Response time: ${healthResult.responseTime}ms`, {
      status: healthResult.status,
      responseTime: healthResult.responseTime,
      error: healthResult.error
    })
    
    // Return appropriate HTTP status
    const httpStatus = healthResult.status === 'healthy' ? 200 : 
                      healthResult.status === 'degraded' ? 200 : 503
    
    return NextResponse.json(healthResult, { status: httpStatus })
    
  } catch (error) {
    console.error('[N8N-HEALTH] Health check failed:', error)
    
    const errorResult: HealthCheckResult = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      responseTime: Date.now() - startTime,
      n8nUrl: 'unknown',
      error: `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
    
    return NextResponse.json(errorResult, { status: 503 })
  }
}

// Optional: Add a POST endpoint for more detailed health checks
export async function POST(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    const body = await request.json()
    const { includeTestRequest = false } = body
    
    // Get basic health first
    const basicHealthResponse = await GET(request)
    const basicHealth = await basicHealthResponse.json()
    
    if (!includeTestRequest || basicHealth.status === 'unhealthy') {
      return NextResponse.json(basicHealth)
    }
    
    // If requested and basic health is OK, try a test request
    try {
      const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/faceflip-generate/110bb724-cd3c-4dde-bdfe-9cb2a0f50d0b'
      
      const testResponse = await fetch(n8nWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'FaceFlip-HealthCheck/1.0'
        },
        body: JSON.stringify({
          uid: 'health-check-test',
          sex: 'unspecified',
          season: 'current',
          test: true
        })
      })
      
      const testResponseTime = Date.now() - startTime
      
      const detailedHealth = {
        ...basicHealth,
        responseTime: testResponseTime,
        testRequest: {
          attempted: true,
          successful: testResponse.ok,
          statusCode: testResponse.status,
          responseTime: testResponseTime
        }
      }
      
      if (!testResponse.ok) {
        detailedHealth.status = 'degraded'
        detailedHealth.error = `Test request failed: ${testResponse.status} ${testResponse.statusText}`
      }
      
      return NextResponse.json(detailedHealth)
      
    } catch (testError) {
      return NextResponse.json({
        ...basicHealth,
        status: 'degraded',
        testRequest: {
          attempted: true,
          successful: false,
          error: testError instanceof Error ? testError.message : 'Unknown test error'
        }
      })
    }
    
  } catch (error) {
    console.error('[N8N-HEALTH] Detailed health check failed:', error)
    
    return NextResponse.json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      responseTime: Date.now() - startTime,
      error: `Detailed health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    }, { status: 503 })
  }
}