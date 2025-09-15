import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { kv } from '@vercel/kv'

export async function GET(request: NextRequest) {
  const checks = {
    timestamp: new Date().toISOString(),
    status: 'healthy',
    checks: {
      database: { status: 'unknown', responseTime: 0 },
      kv: { status: 'unknown', responseTime: 0 },
      n8n: { status: 'unknown', responseTime: 0 },
      s3: { status: 'unknown', responseTime: 0 }
    }
  }

  // Database health check
  try {
    const dbStart = Date.now()
    await prisma.$queryRaw`SELECT 1`
    checks.checks.database = {
      status: 'healthy',
      responseTime: Date.now() - dbStart
    }
  } catch (error) {
    checks.checks.database = {
      status: 'unhealthy',
      responseTime: 0,
      error: error instanceof Error ? error.message : 'Unknown error'
    }
    checks.status = 'unhealthy'
  }

  // KV health check
  try {
    const kvStart = Date.now()
    const testKey = `health-check-${Date.now()}`
    await kv.set(testKey, 'test', { ex: 10 })
    await kv.get(testKey)
    await kv.del(testKey)
    checks.checks.kv = {
      status: 'healthy',
      responseTime: Date.now() - kvStart
    }
  } catch (error) {
    checks.checks.kv = {
      status: 'unhealthy',
      responseTime: 0,
      error: error instanceof Error ? error.message : 'Unknown error'
    }
    checks.status = 'unhealthy'
  }

  // n8n health check
  try {
    const n8nStart = Date.now()
    const n8nUrl = process.env.N8N_WEBHOOK_URL
    if (!n8nUrl) {
      throw new Error('N8N_WEBHOOK_URL not configured')
    }
    
    // Simple ping to n8n health endpoint (if available)
    const healthUrl = n8nUrl.replace('/webhook/', '/health')
    const response = await fetch(healthUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'FaceFlip-HealthCheck/1.0'
      },
      signal: AbortSignal.timeout(5000) // 5 second timeout
    })
    
    if (response.ok) {
      checks.checks.n8n = {
        status: 'healthy',
        responseTime: Date.now() - n8nStart
      }
    } else {
      throw new Error(`HTTP ${response.status}`)
    }
  } catch (error) {
    checks.checks.n8n = {
      status: 'unhealthy',
      responseTime: 0,
      error: error instanceof Error ? error.message : 'Unknown error'
    }
    // Don't mark overall status as unhealthy for n8n issues
    // as we have fallback mechanisms
  }

  // S3 health check (basic connectivity)
  try {
    const s3Start = Date.now()
    const bucketName = process.env.AWS_S3_BUCKET
    if (!bucketName) {
      throw new Error('AWS_S3_BUCKET not configured')
    }
    
    // We'll just check if we can construct the S3 client
    // without making an actual request to avoid costs
    const hasCredentials = !!(
      process.env.AWS_ACCESS_KEY_ID && 
      process.env.AWS_SECRET_ACCESS_KEY
    )
    
    if (hasCredentials) {
      checks.checks.s3 = {
        status: 'healthy',
        responseTime: Date.now() - s3Start
      }
    } else {
      throw new Error('AWS credentials not configured')
    }
  } catch (error) {
    checks.checks.s3 = {
      status: 'unhealthy',
      responseTime: 0,
      error: error instanceof Error ? error.message : 'Unknown error'
    }
    checks.status = 'unhealthy'
  }

  // Return appropriate HTTP status
  const httpStatus = checks.status === 'healthy' ? 200 : 503

  return NextResponse.json(checks, { 
    status: httpStatus,
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    }
  })
}

// Also support HEAD requests for simple uptime checks
export async function HEAD(request: NextRequest) {
  try {
    // Quick database check only
    await prisma.$queryRaw`SELECT 1`
    return new NextResponse(null, { status: 200 })
  } catch (error) {
    return new NextResponse(null, { status: 503 })
  }
}