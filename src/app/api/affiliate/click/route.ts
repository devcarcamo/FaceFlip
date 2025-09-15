import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { lookId, sessionId, userId, affiliateUrl } = body

    // Validate required fields
    if (!lookId || !sessionId || !affiliateUrl) {
      return NextResponse.json(
        { error: 'Missing required fields: lookId, sessionId, affiliateUrl' },
        { status: 400 }
      )
    }

    // Get client IP and user agent for tracking
    const ipAddress = request.headers.get('x-forwarded-for') || 
                     request.headers.get('x-real-ip') || 
                     'unknown'
    const userAgent = request.headers.get('user-agent') || 'unknown'

    // Verify the look exists
    const look = await prisma.look.findUnique({
      where: { id: lookId }
    })

    if (!look) {
      return NextResponse.json(
        { error: 'Look not found' },
        { status: 404 }
      )
    }

    // Create affiliate click record
    const affiliateClick = await prisma.affiliateClick.create({
      data: {
        userId: userId || null,
        sessionId,
        lookId,
        ipAddress,
        userAgent,
        clickedAt: new Date()
      }
    })

    // Update user metrics if user is logged in
    if (userId) {
      await prisma.userMetrics.upsert({
        where: { userId },
        update: {
          totalClicks: { increment: 1 },
          updatedAt: new Date()
        },
        create: {
          userId,
          totalClicks: 1,
          totalSwipes: 0,
          totalLikes: 0,
          totalConversions: 0,
          avgDecisionTime: 0
        }
      })
    }

    return NextResponse.json({
      success: true,
      clickId: affiliateClick.id,
      message: 'Affiliate click tracked successfully'
    })

  } catch (error) {
    console.error('Error tracking affiliate click:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}