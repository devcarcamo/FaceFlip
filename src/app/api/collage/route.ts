import { NextRequest, NextResponse } from 'next/server'
import sharp from 'sharp'
import { getCurrentUser } from '@/lib/auth'
import { getSubscriptionStatus } from '@/lib/subscription'

// Helper functions for collage generation
function getBackgroundFill(background: string, templateName: string): string {
  if (background.startsWith('linear')) {
    if (templateName === 'instagram') return 'url(#premiumGrad)'
    if (templateName === 'tiktok') return 'url(#tiktokGrad)'
    return 'url(#premiumGrad)'
  }
  return background
}

function getTextColor(background: string): string {
  if (background === '#000000' || background.startsWith('linear')) return 'white'
  return '#333333'
}

function getSubtitleColor(background: string): string {
  if (background === '#000000' || background.startsWith('linear')) return '#cccccc'
  return '#666666'
}

function getTemplateEmoji(templateName: string): string {
  const emojis = {
    basic: '📱',
    magazine: '📰',
    instagram: '📸',
    tiktok: '🎵',
    pinterest: '📌',
    facebook: '👥'
  }
  return emojis[templateName as keyof typeof emojis] || '✨'
}

function generateLayoutContent(layout: string, lookIds: string[], width: number, height: number): string {
  const centerX = width / 2
  const centerY = height / 2
  
  switch (layout) {
    case 'grid-2x2':
      return `
        <!-- 2x2 Grid placeholders -->
        <rect x="${width * 0.1}" y="${height * 0.3}" width="${width * 0.35}" height="${height * 0.25}" rx="10" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="2"/>
        <rect x="${width * 0.55}" y="${height * 0.3}" width="${width * 0.35}" height="${height * 0.25}" rx="10" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="2"/>
        <rect x="${width * 0.1}" y="${height * 0.6}" width="${width * 0.35}" height="${height * 0.25}" rx="10" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="2"/>
        <rect x="${width * 0.55}" y="${height * 0.6}" width="${width * 0.35}" height="${height * 0.25}" rx="10" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="2"/>
      `
    
    case 'magazine-vertical':
      return `
        <!-- Magazine layout -->
        <rect x="${width * 0.1}" y="${height * 0.3}" width="${width * 0.8}" height="${height * 0.4}" rx="15" fill="rgba(0,0,0,0.05)" stroke="rgba(0,0,0,0.1)" stroke-width="2"/>
        <rect x="${width * 0.1}" y="${height * 0.75}" width="${width * 0.25}" height="${height * 0.15}" rx="8" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
        <rect x="${width * 0.375}" y="${height * 0.75}" width="${width * 0.25}" height="${height * 0.15}" rx="8" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
        <rect x="${width * 0.65}" y="${height * 0.75}" width="${width * 0.25}" height="${height * 0.15}" rx="8" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
      `
    
    case 'story-vertical':
    case 'tiktok-vertical':
      return `
        <!-- Vertical story layout -->
        <rect x="${width * 0.1}" y="${height * 0.35}" width="${width * 0.8}" height="${height * 0.3}" rx="20" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
        <rect x="${width * 0.1}" y="${height * 0.7}" width="${width * 0.25}" height="${width * 0.25}" rx="15" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
        <rect x="${width * 0.375}" y="${height * 0.7}" width="${width * 0.25}" height="${width * 0.25}" rx="15" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
        <rect x="${width * 0.65}" y="${height * 0.7}" width="${width * 0.25}" height="${width * 0.25}" rx="15" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
      `
    
    case 'pinterest-tall':
      return `
        <!-- Pinterest tall layout -->
        <rect x="${width * 0.1}" y="${height * 0.25}" width="${width * 0.8}" height="${height * 0.5}" rx="15" fill="rgba(0,0,0,0.05)" stroke="rgba(0,0,0,0.1)" stroke-width="2"/>
        <rect x="${width * 0.1}" y="${height * 0.8}" width="${width * 0.8}" height="${height * 0.1}" rx="8" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
      `
    
    case 'square-grid':
      return `
        <!-- Square grid layout -->
        <rect x="${width * 0.05}" y="${height * 0.3}" width="${width * 0.4}" height="${width * 0.4}" rx="10" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="2"/>
        <rect x="${width * 0.55}" y="${height * 0.3}" width="${width * 0.4}" height="${width * 0.4}" rx="10" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="2"/>
      `
    
    default:
      return `
        <!-- Default layout -->
        <rect x="${width * 0.2}" y="${height * 0.4}" width="${width * 0.6}" height="${height * 0.3}" rx="15" fill="rgba(0,0,0,0.1)" stroke="rgba(0,0,0,0.2)" stroke-width="2"/>
      `
  }
}

// Enhanced template definitions with social media optimizations
const templates = {
  basic: {
    name: 'Cuadrícula Básica',
    isPremium: false,
    dimensions: { width: 1080, height: 1080 },
    socialPlatforms: ['general'],
    background: '#f9f9f9',
    watermark: true,
    layout: 'grid-2x2'
  },
  magazine: {
    name: 'Estilo Revista',
    isPremium: true,
    dimensions: { width: 1080, height: 1350 },
    socialPlatforms: ['instagram-post'],
    background: '#ffffff',
    watermark: false,
    layout: 'magazine-vertical'
  },
  instagram: {
    name: 'Instagram Story',
    isPremium: true,
    dimensions: { width: 1080, height: 1920 },
    socialPlatforms: ['instagram-story'],
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    watermark: false,
    layout: 'story-vertical'
  },
  tiktok: {
    name: 'TikTok Vertical',
    isPremium: true,
    dimensions: { width: 1080, height: 1920 },
    socialPlatforms: ['tiktok'],
    background: '#000000',
    watermark: false,
    layout: 'tiktok-vertical'
  },
  pinterest: {
    name: 'Pinterest Pin',
    isPremium: true,
    dimensions: { width: 1000, height: 1500 },
    socialPlatforms: ['pinterest'],
    background: '#ffffff',
    watermark: false,
    layout: 'pinterest-tall'
  },
  facebook: {
    name: 'Facebook Post',
    isPremium: false,
    dimensions: { width: 1200, height: 1200 },
    socialPlatforms: ['facebook'],
    background: '#f0f2f5',
    watermark: true,
    layout: 'square-grid'
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const ids = searchParams.get('ids')
    const templateName = searchParams.get('template') || 'basic'

    if (!ids) {
      return NextResponse.json(
        { error: 'Missing look IDs' },
        { status: 400 }
      )
    }

    const lookIds = ids.split(',')
    const template = templates[templateName as keyof typeof templates]

    if (!template) {
      return NextResponse.json(
        { error: 'Invalid template' },
        { status: 400 }
      )
    }

    // Check if user has access to premium templates
    let isPro = false
    const user = await getCurrentUser()
    
    if (user) {
      try {
        const subscriptionStatus = await getSubscriptionStatus(user.id)
        isPro = subscriptionStatus.isPro
      } catch (error) {
        console.error('Error checking subscription status:', error)
      }
    }

    // Restrict premium templates to Pro users
    if (template.isPremium && !isPro) {
      return NextResponse.json(
        { error: 'Premium template requires Pro subscription' },
        { status: 403 }
      )
    }
    
    // Mock collage generation
    // In production, this would:
    // 1. Download template images from S3 assets bucket
    // 2. Use Sharp to create a 1080x1920 collage
    // 3. Add watermark
    // 4. Return as JPEG

    // Generate collage based on template with optimized dimensions
    const watermarkText = template.watermark ? 'Creado con FaceFlip' : ''
    const templateTitle = template.isPremium ? `${template.name} (Premium)` : template.name
    const { width, height } = template.dimensions
    
    // Calculate responsive text sizes based on template dimensions
    const titleSize = Math.max(24, Math.min(48, width / 25))
    const subtitleSize = Math.max(16, Math.min(24, width / 45))
    const watermarkSize = Math.max(12, Math.min(16, width / 70))
    
    // Generate layout-specific SVG content
    const layoutContent = generateLayoutContent(template.layout, lookIds, width, height)
    
    const collage = await sharp({
      create: {
        width,
        height,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
    .composite([
      {
        input: Buffer.from(`
          <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="premiumGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:#667eea;stop-opacity:1" />
                <stop offset="100%" style="stop-color:#764ba2;stop-opacity:1" />
              </linearGradient>
              <linearGradient id="tiktokGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:#ff0050;stop-opacity:0.8" />
                <stop offset="50%" style="stop-color:#00f2ea;stop-opacity:0.8" />
                <stop offset="100%" style="stop-color:#ff0050;stop-opacity:0.8" />
              </linearGradient>
            </defs>
            
            <!-- Background -->
            <rect width="${width}" height="${height}" fill="${getBackgroundFill(template.background, templateName)}"/>
            
            <!-- Layout-specific content -->
            ${layoutContent}
            
            <!-- Premium header -->
            ${template.isPremium ? `
              <rect x="${width * 0.05}" y="${height * 0.02}" width="${width * 0.9}" height="${height * 0.08}" rx="20" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
              <text x="${width / 2}" y="${height * 0.07}" font-family="Arial" font-size="${titleSize * 0.8}" fill="white" text-anchor="middle" font-weight="bold">
                ✨ ${templateTitle}
              </text>
            ` : ''}
            
            <!-- Main title -->
            <text x="${width / 2}" y="${template.isPremium ? height * 0.2 : height * 0.15}" font-family="Arial" font-size="${titleSize}" fill="${getTextColor(template.background)}" text-anchor="middle" font-weight="bold">
              FaceFlip ${getTemplateEmoji(templateName)}
            </text>
            
            <!-- Subtitle -->
            <text x="${width / 2}" y="${template.isPremium ? height * 0.25 : height * 0.2}" font-family="Arial" font-size="${subtitleSize}" fill="${getSubtitleColor(template.background)}" text-anchor="middle">
              ${lookIds.length} looks seleccionados
            </text>
            
            <!-- Watermark -->
            ${watermarkText ? `
              <text x="${width / 2}" y="${height * 0.95}" font-family="Arial" font-size="${watermarkSize}" fill="#999" text-anchor="middle">
                ${watermarkText}
              </text>
            ` : ''}
            
            <!-- Discrete FaceFlip branding -->
            ${!template.watermark ? `
              <g opacity="0.6">
                <rect x="${width * 0.02}" y="${height * 0.95}" width="${width * 0.15}" height="${height * 0.03}" rx="8" fill="rgba(255,255,255,0.9)" stroke="rgba(0,0,0,0.1)" stroke-width="1"/>
                <text x="${width * 0.095}" y="${height * 0.975}" font-family="Arial" font-size="${watermarkSize}" fill="#333" text-anchor="middle" font-weight="500">
                  FaceFlip
                </text>
              </g>
            ` : `
              <text x="${width / 2}" y="${height * 0.97}" font-family="Arial" font-size="${watermarkSize}" fill="rgba(0,0,0,0.5)" text-anchor="middle">
                ${watermarkText} • faceflip.app
              </text>
            `}
          </svg>
        `),
        gravity: 'center'
      }
    ])
    .jpeg({ 
      quality: template.isPremium ? 95 : 85,
      progressive: true,
      mozjpeg: true
    })
    .toBuffer()

    const filename = `faceflip-${templateName}-collage-${Date.now()}.jpg`
    
    return new NextResponse(collage as any, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    })
    
  } catch (error) {
    console.error('Error in /api/collage:', error)
    return NextResponse.json(
      { error: 'Error generating collage' },
      { status: 500 }
    )
  }
}