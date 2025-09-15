import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getSubscriptionStatus } from '@/lib/subscription'

// Mock trends data - in a real app this would come from a database or external API
const allTrends = [
  {
    id: 'trend-1',
    name: 'Cottagecore Aesthetic',
    description: 'Romantic, rural-inspired fashion with floral prints and vintage silhouettes',
    keywords: ['cottagecore', 'floral', 'vintage', 'romantic', 'rural'],
    isPremium: false,
    releaseDate: '2024-01-01',
    imageUrl: '/trends/cottagecore.jpg'
  },
  {
    id: 'trend-2',
    name: 'Dark Academia',
    description: 'Scholarly, gothic-inspired looks with rich textures and classic pieces',
    keywords: ['dark academia', 'gothic', 'scholarly', 'vintage', 'classic'],
    isPremium: false,
    releaseDate: '2024-01-15',
    imageUrl: '/trends/dark-academia.jpg'
  },
  {
    id: 'trend-3',
    name: 'Y2K Revival',
    description: 'Early 2000s inspired fashion with metallic fabrics and futuristic elements',
    keywords: ['y2k', 'metallic', 'futuristic', '2000s', 'cyber'],
    isPremium: true,
    releaseDate: '2024-02-01',
    imageUrl: '/trends/y2k.jpg'
  },
  {
    id: 'trend-4',
    name: 'Sustainable Minimalism',
    description: 'Eco-friendly, minimalist fashion with neutral tones and clean lines',
    keywords: ['sustainable', 'minimalist', 'eco-friendly', 'neutral', 'clean'],
    isPremium: true,
    releaseDate: '2024-02-15',
    imageUrl: '/trends/sustainable.jpg'
  },
  {
    id: 'trend-5',
    name: 'Neo-Grunge',
    description: 'Modern take on 90s grunge with updated silhouettes and materials',
    keywords: ['grunge', 'neo-grunge', '90s', 'alternative', 'edgy'],
    isPremium: true,
    releaseDate: '2024-03-01',
    imageUrl: '/trends/neo-grunge.jpg'
  }
]

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const includePremium = searchParams.get('premium') === 'true'

    // Get current user
    const user = await getCurrentUser()
    let isPro = false

    if (user) {
      try {
        const subscriptionStatus = await getSubscriptionStatus(user.id)
        isPro = subscriptionStatus.isPro
      } catch (error) {
        console.error('Error checking subscription status:', error)
      }
    }

    // Filter trends based on user's Pro status
    let availableTrends = allTrends

    if (includePremium && !isPro) {
      // Non-Pro users can see premium trends but with limited info
      availableTrends = allTrends.map(trend => {
        if (trend.isPremium) {
          return {
            ...trend,
            description: 'Acceso exclusivo para usuarios Pro',
            keywords: ['premium'],
            imageUrl: '/trends/premium-locked.jpg'
          }
        }
        return trend
      })
    } else if (!includePremium) {
      // Only show free trends
      availableTrends = allTrends.filter(trend => !trend.isPremium)
    }

    // Sort by release date (newest first)
    availableTrends.sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime())

    return NextResponse.json({
      trends: availableTrends,
      isPro,
      totalTrends: allTrends.length,
      premiumTrends: allTrends.filter(t => t.isPremium).length
    })

  } catch (error) {
    console.error('Error fetching trends:', error)
    return NextResponse.json(
      { error: 'Failed to fetch trends' },
      { status: 500 }
    )
  }
}