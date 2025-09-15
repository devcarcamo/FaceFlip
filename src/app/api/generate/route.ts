import { NextRequest, NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3Client } from '@/lib/s3'
import { N8nService, type N8nRequest } from '@/lib/n8n-service'
import { FallbackLooksService } from '@/lib/fallback-looks'

export async function POST(request: NextRequest) {
  try {
    // Generate unique ID for this session
    const uid = uuidv4()
    
    // Get the image data from request
    const imageData = await request.arrayBuffer()
    
    // Upload to S3 temp bucket
    const key = `temp/${uid}.jpg`
    const putCommand = new PutObjectCommand({
      Bucket: process.env.AWS_S3_TEMP_BUCKET || 'faceflip-temp',
      Key: key,
      Body: new Uint8Array(imageData),
      ContentType: 'image/jpeg',
      Metadata: {
        'uploaded-at': new Date().toISOString(),
        'expires-at': new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      }
    })
    
    await s3Client.send(putCommand)
    
    // Generate pre-signed URL for Replicate (30 min expiry)
    const signedUrl = await getSignedUrl(s3Client, putCommand, { expiresIn: 1800 })
    
    // Prepare N8N request
    const n8nRequest: N8nRequest = {
      uid,
      sex: 'unspecified', // en producción podrías detectar esto con IA
      season: 'current'
    }
    
    // Call N8N service with retry logic and caching
    const n8nResponse = await N8nService.generateLooks(n8nRequest)
    
    let looks: any[] = []
    let usedFallback = false
    let cacheUsed = false
    let validationWarnings: string[] = []
    
    if (n8nResponse.success && n8nResponse.looks) {
      looks = n8nResponse.looks
      cacheUsed = n8nResponse.cacheUsed || false
      validationWarnings = n8nResponse.validationWarnings || []
      
      const source = cacheUsed ? 'cache' : 'N8N'
      const attempts = cacheUsed ? 0 : (n8nResponse.retryCount || 0) + 1
      console.log(`[GENERATE] Successfully received ${looks.length} looks from ${source}${attempts > 0 ? ` after ${attempts} attempts` : ''}`)
      
      if (validationWarnings.length > 0) {
        console.warn(`[GENERATE] Validation warnings:`, validationWarnings)
      }
    } else {
      // Use fallback looks when N8N fails
      console.warn(`[GENERATE] N8N failed, using fallback looks. Error: ${n8nResponse.error}`)
      const fallbackLooks = FallbackLooksService.getFallbackLooks({
        sex: n8nRequest.sex,
        season: n8nRequest.season,
        count: 5
      })
      looks = fallbackLooks
      usedFallback = true
    }
    
    // Procesar y validar cada look
    const processedLooks = looks.map((look, index) => ({
      id: look.id || `look-${index}`,
      desc: look.desc || look.description || `Look ${index + 1}`,
      keywords: look.keywords || look.tags || 'moda',
      commission: parseFloat(look.commission) || 0.08,
      imageUrl: look.imageUrl || look.image || `https://via.placeholder.com/512x896/ff${index % 2 === 0 ? '00ff' : '00ff'}/ffffff?text=Look+${index + 1}`,
      affiliateUrl: look.affiliateUrl || look.url || `https://example.com/look-${index + 1}`
    }))
    
    // Store in KV (Redis) - using Vercel KV in production
    const { kvStore } = await import('@/lib/kv')
    await kvStore.hset(`room:${uid}`, { 
      looks: processedLooks, 
      ts: Date.now(),
      sex: 'unspecified',
      season: 'current'
    })
    
    // Add to temp faces set for cleanup
    await kvStore.sadd('tempFaces', key)
    
    // Return success response
    return NextResponse.json({ 
      ok: true, 
      uid,
      looksCount: processedLooks.length,
      looks: processedLooks,
      fallbackUsed: usedFallback,
      cacheUsed: cacheUsed,
      retryCount: n8nResponse.retryCount || 0,
      validationWarnings: validationWarnings.length > 0 ? validationWarnings : undefined
    })
    
  } catch (error) {
    console.error('[GENERATE] Critical error in /api/generate:', error)
    
    // En caso de error crítico, usar fallback looks como último recurso
    try {
      const emergencyFallbackLooks = FallbackLooksService.getFallbackLooks({
        sex: 'unspecified',
        season: 'current',
        count: 5
      })
      
      const processedEmergencyLooks = emergencyFallbackLooks.map((look, index) => ({
        id: look.id,
        desc: look.desc,
        keywords: look.keywords,
        commission: look.commission,
        imageUrl: look.imageUrl,
        affiliateUrl: look.affiliateUrl
      }))
      
      console.log(`[GENERATE] Using emergency fallback looks (${processedEmergencyLooks.length} looks)`)
      
      return NextResponse.json({ 
        ok: true, 
        uid: uuidv4(),
        looksCount: processedEmergencyLooks.length,
        looks: processedEmergencyLooks,
        fallbackUsed: true,
        error: "Sistema temporalmente no disponible, mostrando looks de ejemplo",
        criticalError: true
      })
    } catch (fallbackError) {
      console.error('[GENERATE] Even fallback system failed:', fallbackError)
      
      // Absolute last resort - minimal response
      return NextResponse.json({ 
        ok: false,
        error: "Servicio temporalmente no disponible. Por favor, inténtalo de nuevo más tarde.",
        uid: uuidv4(),
        looksCount: 0,
        looks: [],
        criticalError: true
      }, { status: 503 })
    }
  }
}