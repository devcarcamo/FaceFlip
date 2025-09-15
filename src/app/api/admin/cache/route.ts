// Cache management API for administrators
import { NextRequest, NextResponse } from 'next/server'
import { LookCacheService } from '@/lib/look-cache'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')

    switch (action) {
      case 'stats':
        const stats = await LookCacheService.getCacheStats()
        return NextResponse.json({
          success: true,
          stats
        })

      default:
        return NextResponse.json({
          success: false,
          error: 'Invalid action. Supported actions: stats'
        }, { status: 400 })
    }

  } catch (error) {
    console.error('[CACHE-API] Error in GET:', error)
    return NextResponse.json({
      success: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, sex, season } = body

    switch (action) {
      case 'clear':
        if (sex || season) {
          // Clear specific cache
          const cleared = await LookCacheService.clearCache({ sex, season })
          return NextResponse.json({
            success: true,
            message: `Cache cleared for sex: ${sex || 'any'}, season: ${season || 'any'}`,
            cleared
          })
        } else {
          // Clear all caches
          const clearedCount = await LookCacheService.clearAllCaches()
          return NextResponse.json({
            success: true,
            message: `Cleared ${clearedCount} cache entries`,
            clearedCount
          })
        }

      case 'warmup':
        // This would require implementing a warmup function
        return NextResponse.json({
          success: false,
          error: 'Warmup functionality not implemented in this endpoint'
        }, { status: 501 })

      default:
        return NextResponse.json({
          success: false,
          error: 'Invalid action. Supported actions: clear, warmup'
        }, { status: 400 })
    }

  } catch (error) {
    console.error('[CACHE-API] Error in POST:', error)
    return NextResponse.json({
      success: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sex = searchParams.get('sex')
    const season = searchParams.get('season')

    const cleared = await LookCacheService.clearCache({ 
      sex: sex || undefined, 
      season: season || undefined 
    })

    return NextResponse.json({
      success: true,
      message: `Cache entry cleared`,
      cleared
    })

  } catch (error) {
    console.error('[CACHE-API] Error in DELETE:', error)
    return NextResponse.json({
      success: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
}