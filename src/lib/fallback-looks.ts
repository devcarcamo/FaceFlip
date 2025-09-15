// Fallback looks system for when N8N/OpenAI fails
import { v4 as uuidv4 } from 'uuid'

export interface FallbackLook {
  id: string
  desc: string
  keywords: string
  commission: number
  imageUrl: string
  affiliateUrl: string
}

export interface FallbackLooksOptions {
  sex?: string
  season?: string
  count?: number
}

class FallbackLooksService {
  private static readonly FALLBACK_LOOKS: Record<string, FallbackLook[]> = {
    // Looks universales (unisex)
    universal: [
      {
        id: 'fallback-universal-1',
        desc: 'Conjunto casual urbano - Jeans y camiseta básica',
        keywords: 'jeans,camiseta,casual,urbano,básico',
        commission: 0.08,
        imageUrl: 'https://via.placeholder.com/512x896/4F46E5/ffffff?text=Casual+Urbano',
        affiliateUrl: 'https://example.com/casual-urbano'
      },
      {
        id: 'fallback-universal-2',
        desc: 'Look deportivo cómodo - Joggers y sudadera',
        keywords: 'deportivo,joggers,sudadera,cómodo,athleisure',
        commission: 0.10,
        imageUrl: 'https://via.placeholder.com/512x896/059669/ffffff?text=Look+Deportivo',
        affiliateUrl: 'https://example.com/deportivo'
      },
      {
        id: 'fallback-universal-3',
        desc: 'Estilo minimalista - Pantalón chino y polo',
        keywords: 'minimalista,chino,polo,elegante,simple',
        commission: 0.12,
        imageUrl: 'https://via.placeholder.com/512x896/7C3AED/ffffff?text=Minimalista',
        affiliateUrl: 'https://example.com/minimalista'
      },
      {
        id: 'fallback-universal-4',
        desc: 'Look vintage retro - Vaqueros vintage y camiseta gráfica',
        keywords: 'vintage,retro,vaqueros,gráfica,alternativo',
        commission: 0.09,
        imageUrl: 'https://via.placeholder.com/512x896/DC2626/ffffff?text=Vintage+Retro',
        affiliateUrl: 'https://example.com/vintage'
      },
      {
        id: 'fallback-universal-5',
        desc: 'Conjunto smart casual - Blazer y jeans oscuros',
        keywords: 'smart,casual,blazer,jeans,profesional',
        commission: 0.15,
        imageUrl: 'https://via.placeholder.com/512x896/1F2937/ffffff?text=Smart+Casual',
        affiliateUrl: 'https://example.com/smart-casual'
      }
    ],

    // Looks femeninos
    female: [
      {
        id: 'fallback-female-1',
        desc: 'Vestido floral primavera - Perfecto para el día',
        keywords: 'vestido,floral,primavera,femenino,romántico',
        commission: 0.12,
        imageUrl: 'https://via.placeholder.com/512x896/EC4899/ffffff?text=Vestido+Floral',
        affiliateUrl: 'https://example.com/vestido-floral'
      },
      {
        id: 'fallback-female-2',
        desc: 'Look boho chic - Falda midi y blusa suelta',
        keywords: 'boho,chic,falda,midi,blusa,bohemio',
        commission: 0.10,
        imageUrl: 'https://via.placeholder.com/512x896/F59E0B/ffffff?text=Boho+Chic',
        affiliateUrl: 'https://example.com/boho-chic'
      },
      {
        id: 'fallback-female-3',
        desc: 'Conjunto elegante - Blazer y pantalón de vestir',
        keywords: 'elegante,blazer,pantalón,vestir,profesional',
        commission: 0.14,
        imageUrl: 'https://via.placeholder.com/512x896/1E40AF/ffffff?text=Elegante+Pro',
        affiliateUrl: 'https://example.com/elegante-profesional'
      },
      {
        id: 'fallback-female-4',
        desc: 'Look casual chic - Jeans mom y crop top',
        keywords: 'casual,chic,jeans,mom,crop,top,moderno',
        commission: 0.08,
        imageUrl: 'https://via.placeholder.com/512x896/BE185D/ffffff?text=Casual+Chic',
        affiliateUrl: 'https://example.com/casual-chic'
      },
      {
        id: 'fallback-female-5',
        desc: 'Vestido de noche elegante - Para ocasiones especiales',
        keywords: 'vestido,noche,elegante,especial,formal',
        commission: 0.18,
        imageUrl: 'https://via.placeholder.com/512x896/7C2D12/ffffff?text=Noche+Elegante',
        affiliateUrl: 'https://example.com/vestido-noche'
      }
    ],

    // Looks masculinos
    male: [
      {
        id: 'fallback-male-1',
        desc: 'Look casual masculino - Camisa y chinos',
        keywords: 'casual,masculino,camisa,chinos,clásico',
        commission: 0.10,
        imageUrl: 'https://via.placeholder.com/512x896/374151/ffffff?text=Casual+Masculino',
        affiliateUrl: 'https://example.com/casual-masculino'
      },
      {
        id: 'fallback-male-2',
        desc: 'Estilo urbano - Hoodie y joggers premium',
        keywords: 'urbano,hoodie,joggers,premium,streetwear',
        commission: 0.12,
        imageUrl: 'https://via.placeholder.com/512x896/111827/ffffff?text=Urbano+Premium',
        affiliateUrl: 'https://example.com/urbano-premium'
      },
      {
        id: 'fallback-male-3',
        desc: 'Look formal - Traje completo para oficina',
        keywords: 'formal,traje,oficina,profesional,elegante',
        commission: 0.20,
        imageUrl: 'https://via.placeholder.com/512x896/1F2937/ffffff?text=Formal+Oficina',
        affiliateUrl: 'https://example.com/traje-formal'
      },
      {
        id: 'fallback-male-4',
        desc: 'Estilo preppy - Polo y pantalón caqui',
        keywords: 'preppy,polo,caqui,clásico,americano',
        commission: 0.11,
        imageUrl: 'https://via.placeholder.com/512x896/059669/ffffff?text=Preppy+Style',
        affiliateUrl: 'https://example.com/preppy'
      },
      {
        id: 'fallback-male-5',
        desc: 'Look weekend - Henley y jeans cómodos',
        keywords: 'weekend,henley,jeans,cómodo,relajado',
        commission: 0.09,
        imageUrl: 'https://via.placeholder.com/512x896/7C3AED/ffffff?text=Weekend+Look',
        affiliateUrl: 'https://example.com/weekend'
      }
    ]
  }

  private static readonly SEASONAL_MODIFIERS: Record<string, Partial<FallbackLook>> = {
    spring: {
      keywords: 'primavera,fresco,ligero,colores,vibrante'
    },
    summer: {
      keywords: 'verano,fresco,ligero,transpirable,cómodo'
    },
    autumn: {
      keywords: 'otoño,capas,cálido,acogedor,tierra'
    },
    winter: {
      keywords: 'invierno,abrigado,capas,cálido,elegante'
    },
    current: {
      keywords: 'actual,tendencia,moderno,estilo'
    }
  }

  static getFallbackLooks(options: FallbackLooksOptions = {}): FallbackLook[] {
    const { sex = 'unspecified', season = 'current', count = 5 } = options
    
    console.log(`[FALLBACK] Generating ${count} fallback looks for sex: ${sex}, season: ${season}`)

    let availableLooks: FallbackLook[] = []

    // Select looks based on sex
    switch (sex.toLowerCase()) {
      case 'female':
      case 'mujer':
      case 'f':
        availableLooks = [...this.FALLBACK_LOOKS.female, ...this.FALLBACK_LOOKS.universal]
        break
      case 'male':
      case 'hombre':
      case 'm':
        availableLooks = [...this.FALLBACK_LOOKS.male, ...this.FALLBACK_LOOKS.universal]
        break
      default:
        availableLooks = [...this.FALLBACK_LOOKS.universal]
        break
    }

    // Apply seasonal modifiers
    const seasonalModifier = this.SEASONAL_MODIFIERS[season.toLowerCase()] || this.SEASONAL_MODIFIERS.current
    
    const modifiedLooks = availableLooks.map(look => ({
      ...look,
      id: `${look.id}-${uuidv4().slice(0, 8)}`, // Make IDs unique
      keywords: seasonalModifier.keywords 
        ? `${look.keywords},${seasonalModifier.keywords}`
        : look.keywords
    }))

    // Shuffle and return requested count
    const shuffled = this.shuffleArray(modifiedLooks)
    const selected = shuffled.slice(0, Math.min(count, shuffled.length))

    console.log(`[FALLBACK] Selected ${selected.length} fallback looks:`, 
      selected.map(look => ({ id: look.id, desc: look.desc })))

    return selected
  }

  private static shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled
  }

  static getRandomFallbackLook(sex?: string): FallbackLook {
    const looks = this.getFallbackLooks({ sex, count: 1 })
    return looks[0]
  }

  static validateLook(look: any): look is FallbackLook {
    return (
      look !== null &&
      typeof look === 'object' &&
      typeof look.id === 'string' &&
      typeof look.desc === 'string' &&
      typeof look.keywords === 'string' &&
      typeof look.commission === 'number' &&
      typeof look.imageUrl === 'string' &&
      typeof look.affiliateUrl === 'string'
    )
  }
}

export { FallbackLooksService }