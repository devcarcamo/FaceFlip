import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getSubscriptionStatus } from '@/lib/subscription'

// Enhanced template definitions with social media optimizations
const templateDefinitions = {
  basic: {
    id: 'basic',
    name: 'Cuadrícula Básica',
    description: 'Diseño simple en cuadrícula para uso general',
    isPremium: false,
    dimensions: { width: 1080, height: 1080 },
    socialPlatforms: ['general'],
    background: '#f9f9f9',
    watermark: true,
    layout: 'grid-2x2'
  },
  magazine: {
    id: 'magazine',
    name: 'Estilo Revista',
    description: 'Diseño elegante tipo revista con tipografía moderna',
    isPremium: true,
    dimensions: { width: 1080, height: 1350 },
    socialPlatforms: ['instagram-post'],
    background: '#ffffff',
    watermark: false,
    layout: 'magazine-vertical'
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram Story',
    description: 'Optimizado para historias de Instagram (9:16)',
    isPremium: true,
    dimensions: { width: 1080, height: 1920 },
    socialPlatforms: ['instagram-story'],
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    watermark: false,
    layout: 'story-vertical'
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok Vertical',
    description: 'Formato vertical para TikTok con fondo oscuro',
    isPremium: true,
    dimensions: { width: 1080, height: 1920 },
    socialPlatforms: ['tiktok'],
    background: '#000000',
    watermark: false,
    layout: 'tiktok-vertical'
  },
  pinterest: {
    id: 'pinterest',
    name: 'Pinterest Pin',
    description: 'Formato alargado ideal para Pinterest',
    isPremium: true,
    dimensions: { width: 1000, height: 1500 },
    socialPlatforms: ['pinterest'],
    background: '#ffffff',
    watermark: false,
    layout: 'pinterest-tall'
  },
  facebook: {
    id: 'facebook',
    name: 'Facebook Post',
    description: 'Formato cuadrado para posts de Facebook',
    isPremium: false,
    dimensions: { width: 1200, height: 1200 },
    socialPlatforms: ['facebook'],
    background: '#f0f2f5',
    watermark: true,
    layout: 'square-grid'
  }
}

export async function GET() {
  try {
    // Get current user and subscription status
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

    // Prepare templates with availability info
    const templates = Object.values(templateDefinitions).map(template => ({
      ...template,
      available: !template.isPremium || isPro,
      locked: template.isPremium && !isPro
    }))

    return NextResponse.json({
      templates,
      isPro,
      totalTemplates: templates.length,
      availableTemplates: templates.filter(t => t.available).length
    })

  } catch (error) {
    console.error('Error in /api/collage/templates:', error)
    return NextResponse.json(
      { error: 'Error loading templates' },
      { status: 500 }
    )
  }
}