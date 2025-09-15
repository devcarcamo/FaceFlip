import { NextRequest, NextResponse } from 'next/server'
import { AffiliateService } from '@/lib/affiliate'
import crypto from 'crypto'

// Webhook secret for validating requests from affiliate partners
const WEBHOOK_SECRET = process.env.AFFILIATE_WEBHOOK_SECRET || 'default-secret'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const signature = request.headers.get('x-signature')
    
    // Validate webhook signature
    if (!validateWebhookSignature(JSON.stringify(body), signature)) {
      return NextResponse.json(
        { error: 'Invalid webhook signature' },
        { status: 401 }
      )
    }

    const conversionData = {
      affiliateClickId: body.affiliateClickId,
      orderId: body.orderId,
      amount: body.amount,
      currency: body.currency || 'EUR',
      commissionRate: body.commissionRate,
      partnerName: body.partnerName,
      customerEmail: body.customerEmail
    }

    // Validate conversion data
    const validationErrors = AffiliateService.validateConversionData(conversionData)
    if (validationErrors.length > 0) {
      return NextResponse.json(
        { error: 'Validation failed', details: validationErrors },
        { status: 400 }
      )
    }

    // Record the conversion
    const conversion = await AffiliateService.recordConversion(conversionData)

    // Log conversion for analytics
    console.log(`Conversion recorded: ${conversion.id} - ${conversion.amount} ${conversion.currency} - Commission: ${conversion.commission}`)

    return NextResponse.json({
      success: true,
      conversionId: conversion.id,
      commission: conversion.commission,
      message: 'Conversion recorded successfully'
    })

  } catch (error) {
    console.error('Error processing conversion webhook:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

function validateWebhookSignature(payload: string, signature: string | null): boolean {
  if (!signature) return false
  
  try {
    const expectedSignature = crypto
      .createHmac('sha256', WEBHOOK_SECRET)
      .update(payload)
      .digest('hex')
    
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    )
  } catch (error) {
    console.error('Error validating webhook signature:', error)
    return false
  }
}

// GET endpoint for webhook verification (some partners require this)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const challenge = searchParams.get('challenge')
  
  if (challenge) {
    return NextResponse.json({ challenge })
  }
  
  return NextResponse.json({ 
    status: 'Affiliate conversion webhook endpoint is active',
    timestamp: new Date().toISOString()
  })
}