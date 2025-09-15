import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { 
  getUserUsageLimits, 
  getSessionUsageLimits, 
  incrementUserSwipeCount, 
  incrementSessionSwipeCount 
} from '@/lib/usage-limits'
import { db } from '@/lib/db'
import { kvStore } from '@/lib/kv'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { direction, look, uid } = body

    if (!direction || !look || !uid) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Get current user (if authenticated)
    const user = await getCurrentUser()
    
    let usageLimits
    
    if (user) {
      // Check usage limits for authenticated user
      usageLimits = await getUserUsageLimits(user.id)
      
      if (!usageLimits.canSwipe) {
        return NextResponse.json(
          { 
            error: 'Daily swipe limit reached',
            code: 'DAILY_LIMIT_REACHED',
            usageLimits 
          },
          { status: 429 }
        )
      }
      
      // Increment swipe count
      usageLimits = await incrementUserSwipeCount(user.id)
      
      // Save like to database if user liked the look
      if (direction === 'right') {
        await db.like.upsert({
          where: {
            sessionId_lookId: {
              sessionId: uid,
              lookId: look.id
            }
          },
          update: {},
          create: {
            userId: user.id,
            sessionId: uid,
            lookId: look.id
          }
        })
      }
    } else {
      // Check usage limits for anonymous session
      usageLimits = await getSessionUsageLimits(uid)
      
      if (!usageLimits.canSwipe) {
        return NextResponse.json(
          { 
            error: 'Daily swipe limit reached',
            code: 'DAILY_LIMIT_REACHED',
            usageLimits 
          },
          { status: 429 }
        )
      }
      
      // Increment swipe count for session
      usageLimits = await incrementSessionSwipeCount(uid)
      
      // Save like to KV store if user liked the look
      if (direction === 'right') {
        await kvStore.lpush(`likes:${uid}`, JSON.stringify(look))
      }
    }

    // Track affiliate click if user liked the look
    if (direction === 'right') {
      const ipAddress = request.headers.get('x-forwarded-for') || 
                       request.headers.get('x-real-ip') || 
                       'unknown'
      const userAgent = request.headers.get('user-agent') || 'unknown'
      
      await db.affiliateClick.create({
        data: {
          userId: user?.id,
          sessionId: uid,
          lookId: look.id,
          ipAddress,
          userAgent
        }
      })
    }

    return NextResponse.json({ 
      success: true,
      direction,
      usageLimits
    })
    
  } catch (error) {
    console.error('Error in /api/swipe:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET endpoint to check current usage limits
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const uid = searchParams.get('uid')
    
    if (!uid) {
      return NextResponse.json(
        { error: 'Missing session ID' },
        { status: 400 }
      )
    }

    const user = await getCurrentUser()
    let usageLimits
    
    if (user) {
      usageLimits = await getUserUsageLimits(user.id)
    } else {
      usageLimits = await getSessionUsageLimits(uid)
    }

    return NextResponse.json({ usageLimits })
    
  } catch (error) {
    console.error('Error getting usage limits:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}