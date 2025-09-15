// Social media platform specifications and utilities

export interface SocialPlatformSpec {
  id: string
  name: string
  dimensions: {
    width: number
    height: number
  }
  aspectRatio: number
  maxFileSize: number // in MB
  supportedFormats: string[]
  templateId: string
  isPremium: boolean
  category: 'story' | 'post' | 'pin' | 'video'
}

export const socialPlatforms: Record<string, SocialPlatformSpec> = {
  'instagram-story': {
    id: 'instagram-story',
    name: 'Instagram Story',
    dimensions: { width: 1080, height: 1920 },
    aspectRatio: 9/16,
    maxFileSize: 30,
    supportedFormats: ['jpg', 'png', 'gif'],
    templateId: 'instagram',
    isPremium: true,
    category: 'story'
  },
  'instagram-post': {
    id: 'instagram-post',
    name: 'Instagram Post',
    dimensions: { width: 1080, height: 1350 },
    aspectRatio: 4/5,
    maxFileSize: 30,
    supportedFormats: ['jpg', 'png'],
    templateId: 'magazine',
    isPremium: true,
    category: 'post'
  },
  'instagram-square': {
    id: 'instagram-square',
    name: 'Instagram Square',
    dimensions: { width: 1080, height: 1080 },
    aspectRatio: 1,
    maxFileSize: 30,
    supportedFormats: ['jpg', 'png'],
    templateId: 'basic',
    isPremium: false,
    category: 'post'
  },
  'tiktok': {
    id: 'tiktok',
    name: 'TikTok',
    dimensions: { width: 1080, height: 1920 },
    aspectRatio: 9/16,
    maxFileSize: 287,
    supportedFormats: ['jpg', 'png'],
    templateId: 'tiktok',
    isPremium: true,
    category: 'video'
  },
  'facebook-post': {
    id: 'facebook-post',
    name: 'Facebook Post',
    dimensions: { width: 1200, height: 1200 },
    aspectRatio: 1,
    maxFileSize: 25,
    supportedFormats: ['jpg', 'png'],
    templateId: 'facebook',
    isPremium: false,
    category: 'post'
  },
  'facebook-story': {
    id: 'facebook-story',
    name: 'Facebook Story',
    dimensions: { width: 1080, height: 1920 },
    aspectRatio: 9/16,
    maxFileSize: 25,
    supportedFormats: ['jpg', 'png'],
    templateId: 'instagram',
    isPremium: true,
    category: 'story'
  },
  'pinterest': {
    id: 'pinterest',
    name: 'Pinterest Pin',
    dimensions: { width: 1000, height: 1500 },
    aspectRatio: 2/3,
    maxFileSize: 20,
    supportedFormats: ['jpg', 'png'],
    templateId: 'pinterest',
    isPremium: true,
    category: 'pin'
  },
  'twitter': {
    id: 'twitter',
    name: 'Twitter/X',
    dimensions: { width: 1200, height: 675 },
    aspectRatio: 16/9,
    maxFileSize: 5,
    supportedFormats: ['jpg', 'png', 'gif'],
    templateId: 'basic',
    isPremium: false,
    category: 'post'
  },
  'linkedin': {
    id: 'linkedin',
    name: 'LinkedIn',
    dimensions: { width: 1200, height: 627 },
    aspectRatio: 1.91,
    maxFileSize: 5,
    supportedFormats: ['jpg', 'png'],
    templateId: 'basic',
    isPremium: false,
    category: 'post'
  }
}

export function getSocialShareUrl(platform: string, text: string, url: string): string | null {
  const encodedText = encodeURIComponent(text)
  const encodedUrl = encodeURIComponent(url)
  
  switch (platform) {
    case 'facebook-post':
    case 'facebook-story':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`
    
    case 'twitter':
      return `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`
    
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`
    
    case 'pinterest':
      return `https://pinterest.com/pin/create/button/?url=${encodedUrl}&description=${encodedText}`
    
    // Instagram, TikTok don't support direct URL sharing
    case 'instagram-story':
    case 'instagram-post':
    case 'instagram-square':
    case 'tiktok':
      return null
    
    default:
      return null
  }
}

export function getSharingTips(platformId: string): string[] {
  switch (platformId) {
    case 'instagram-story':
      return [
        'Descarga la imagen y súbela desde la app de Instagram',
        'Usa hashtags como #FaceFlip #Fashion #OOTD #AI',
        'Menciona @faceflip.app para que te veamos',
        'Añade stickers y texto para más engagement'
      ]
    
    case 'instagram-post':
    case 'instagram-square':
      return [
        'Descarga la imagen y súbela desde la app de Instagram',
        'Escribe un caption atractivo sobre tu estilo',
        'Usa hashtags relevantes: #FaceFlip #Fashion #OOTD #Style',
        'Etiqueta a marcas de las prendas si las conoces'
      ]
    
    case 'tiktok':
      return [
        'Perfecto para videos de "outfit of the day"',
        'Añade música trending para más alcance',
        'Usa hashtags como #FaceFlip #OOTD #Fashion #AI',
        'Crea contenido sobre cómo elegir outfits'
      ]
    
    case 'facebook-post':
    case 'facebook-story':
      return [
        'Comparte con tus amigos para obtener opiniones',
        'Perfecto para grupos de moda y estilo',
        'Añade una pregunta para generar engagement',
        'Cuenta la historia detrás de tu selección'
      ]
    
    case 'pinterest':
      return [
        'Ideal para tableros de inspiración de moda',
        'Añade una descripción detallada de los looks',
        'Incluye palabras clave como "outfit inspiration"',
        'Crea tableros temáticos por estilo o ocasión'
      ]
    
    case 'twitter':
      return [
        'Comparte tu proceso de selección de outfits',
        'Usa hashtags trending de moda',
        'Interactúa con la comunidad fashion',
        'Haz hilos sobre consejos de estilo'
      ]
    
    case 'linkedin':
      return [
        'Perfecto para outfits profesionales',
        'Comparte consejos sobre vestimenta laboral',
        'Conecta moda con desarrollo profesional',
        'Ideal para contenido sobre personal branding'
      ]
    
    default:
      return [
        'Comparte tu estilo único con el mundo',
        'Usa hashtags relevantes para tu audiencia',
        'Interactúa con otros usuarios de moda',
        'Cuenta la historia detrás de tus looks'
      ]
  }
}

export function getOptimalQuality(platformId: string): number {
  const platform = socialPlatforms[platformId]
  if (!platform) return 85
  
  // Higher quality for premium platforms and larger images
  if (platform.isPremium) return 95
  if (platform.maxFileSize >= 20) return 90
  if (platform.maxFileSize >= 10) return 85
  return 80
}

export function validateImageForPlatform(
  imageSize: number, 
  platformId: string
): { valid: boolean; message?: string } {
  const platform = socialPlatforms[platformId]
  if (!platform) {
    return { valid: false, message: 'Plataforma no soportada' }
  }
  
  const maxSizeBytes = platform.maxFileSize * 1024 * 1024
  if (imageSize > maxSizeBytes) {
    return { 
      valid: false, 
      message: `La imagen es muy grande. Máximo ${platform.maxFileSize}MB para ${platform.name}` 
    }
  }
  
  return { valid: true }
}

export function getRecommendedHashtags(platformId: string): string[] {
  const commonHashtags = ['#FaceFlip', '#Fashion', '#AI', '#Style']
  
  switch (platformId) {
    case 'instagram-story':
    case 'instagram-post':
    case 'instagram-square':
      return [...commonHashtags, '#OOTD', '#Outfit', '#InstaFashion', '#StyleInspo']
    
    case 'tiktok':
      return [...commonHashtags, '#OOTD', '#Outfit', '#FashionTok', '#StyleTok', '#AIFashion']
    
    case 'pinterest':
      return [...commonHashtags, '#OutfitInspiration', '#FashionInspiration', '#StyleGuide']
    
    case 'twitter':
      return [...commonHashtags, '#OOTD', '#FashionTech']
    
    case 'linkedin':
      return [...commonHashtags, '#ProfessionalStyle', '#WorkWear', '#PersonalBranding']
    
    default:
      return commonHashtags
  }
}