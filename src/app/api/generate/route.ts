import { NextRequest, NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3Client } from '@/lib/s3'

// Mock n8n webhook response - in production this would call the actual n8n workflow
const mockN8nResponse = (uid: string) => {
  return [
    {
      id: "lk19",
      desc: "Crop top verde + wide jeans",
      keywords: "crop,jeans,verde",
      commission: 0.08,
      imageUrl: `https://via.placeholder.com/512x896/00ff00/ffffff?text=Look+1`,
      affiliateUrl: "https://shein.top/xxxx"
    },
    {
      id: "lk20",
      desc: "Vestido floral verano",
      keywords: "vestido,floral,verano",
      commission: 0.10,
      imageUrl: `https://via.placeholder.com/512x896/ff00ff/ffffff?text=Look+2`,
      affiliateUrl: "https://shein.top/yyyy"
    },
    {
      id: "lk21",
      desc: "Blazer negro + camisa blanca",
      keywords: "blazer,negro,camisa,formal",
      commission: 0.12,
      imageUrl: `https://via.placeholder.com/512x896/000000/ffffff?text=Look+3`,
      affiliateUrl: "https://shein.top/zzzz"
    },
    {
      id: "lk22",
      desc: "Jeans boyfriend + camiseta oversize",
      keywords: "jeans,boyfriend,camiseta,casual",
      commission: 0.08,
      imageUrl: `https://via.placeholder.com/512x896/0000ff/ffffff?text=Look+4`,
      affiliateUrl: "https://shein.top/aaaa"
    },
    {
      id: "lk23",
      desc: "Falda plisada + top básico",
      keywords: "falda,plisada,top,básico",
      commission: 0.09,
      imageUrl: `https://via.placeholder.com/512x896/ffff00/000000?text=Look+5`,
      affiliateUrl: "https://shein.top/bbbb"
    }
  ]
}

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
    
    // Mock n8n webhook call - in production, this would be:
    // const n8nResponse = await fetch(process.env.N8N_WEBHOOK_URL, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ uid, sex: 'unspecified', season: 'current' })
    // })
    // const looks = await n8nResponse.json()
    
    // For now, use mock data
    const looks = mockN8nResponse(uid)
    
    // Store in KV (Redis) - in production, you'd use Vercel KV
    // For now, we'll simulate this with in-memory storage
    // In production: await kv.hset(`room:${uid}`, { looks, ts: Date.now() })
    
    // Add to temp faces set for cleanup
    // In production: await kv.sadd('tempFaces', key)
    
    // Return success response
    return NextResponse.json({ 
      ok: true, 
      uid,
      looksCount: looks.length
    })
    
  } catch (error) {
    console.error('Error in /api/generate:', error)
    return NextResponse.json(
      { error: 'Error processing image' },
      { status: 500 }
    )
  }
}