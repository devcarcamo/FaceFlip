import { NextRequest, NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3Client } from '@/lib/s3'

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
    
    // Llamar al webhook de n8n
    const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/faceflip-generate/110bb724-cd3c-4dde-bdfe-9cb2a0f50d0b'
    
    console.log('Calling n8n webhook:', n8nWebhookUrl)
    
    const n8nResponse = await fetch(n8nWebhookUrl, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'User-Agent': 'FaceFlip/1.0'
      },
      body: JSON.stringify({ 
        uid, 
        sex: 'unspecified', // en producción podrías detectar esto con IA
        season: 'current'
      })
    })

    if (!n8nResponse.ok) {
      console.error('n8n response error:', n8nResponse.status, n8nResponse.statusText)
      throw new Error(`Error en el webhook de n8n: ${n8nResponse.status}`)
    }

    const looks = await n8nResponse.json()
    console.log('n8n response looks:', looks)
    
    // Validar que recibimos un array de looks
    if (!Array.isArray(looks)) {
      throw new Error('La respuesta de n8n no es un array válido')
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
    
    // Store in KV (Redis) - en producción, usarías Vercel KV
    // Por ahora, usamos el mock KV
    const { mockKV } = await import('@/lib/s3')
    await mockKV.hset(`room:${uid}`, { 
      looks: processedLooks, 
      ts: Date.now(),
      sex: 'unspecified',
      season: 'current'
    })
    
    // Add to temp faces set for cleanup
    await mockKV.sadd('tempFaces', key)
    
    // Return success response
    return NextResponse.json({ 
      ok: true, 
      uid,
      looksCount: processedLooks.length,
      looks: processedLooks // Incluir los looks en la respuesta para desarrollo
    })
    
  } catch (error) {
    console.error('Error in /api/generate:', error)
    
    // En caso de error, devolver una respuesta con datos de fallback
    const fallbackLooks = [
      {
        id: "fallback-1",
        desc: "Vestido floral verano",
        keywords: "vestido,floral,verano",
        commission: 0.10,
        imageUrl: "https://via.placeholder.com/512x896/ff00ff/ffffff?text=Vestido+Floral",
        affiliateUrl: "https://example.com/vestido"
      },
      {
        id: "fallback-2",
        desc: "Jeans boyfriend + camiseta",
        keywords: "jeans,boyfriend,camiseta,casual",
        commission: 0.08,
        imageUrl: "https://via.placeholder.com/512x896/0000ff/ffffff?text=Jeans+Boyfriend",
        affiliateUrl: "https://example.com/jeans"
      }
    ]
    
    return NextResponse.json({ 
      ok: true, 
      uid: uuidv4(),
      looksCount: fallbackLooks.length,
      looks: fallbackLooks,
      warning: "Usando datos de fallback debido a un error en el procesamiento"
    })
  }
}