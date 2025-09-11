'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import SwipeDeck from '@/components/SwipeDeck'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Loader2, Download, ArrowLeft } from 'lucide-react'

interface Look {
  id: string
  desc: string
  keywords: string
  commission: number
  imageUrl: string
  affiliateUrl: string
}

function SwipeContent() {
  const searchParams = useSearchParams()
  const uid = searchParams.get('id')
  const [looks, setLooks] = useState<Look[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [likedItems, setLikedItems] = useState<Look[]>([])

  // Mock data - in production, this would come from KV storage
  const mockLooks: Look[] = [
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

  useEffect(() => {
    if (!uid) {
      setError('ID de sesión no válido')
      setLoading(false)
      return
    }

    // In production, fetch from KV storage
    // const fetchData = async () => {
    //   try {
    //     const response = await fetch(`/api/get-looks?uid=${uid}`)
    //     const data = await response.json()
    //     setLooks(data.looks)
    //   } catch (err) {
    //     setError('Error al cargar los looks')
    //   } finally {
    //     setLoading(false)
    //   }
    // }
    // fetchData()

    // For now, use mock data
    setTimeout(() => {
      setLooks(mockLooks)
      setLoading(false)
    }, 1000)
  }, [uid])

  const handleSwipe = async (direction: string, look: Look) => {
    if (direction === 'right') {
      // User liked the item
      setLikedItems(prev => [...prev, look])
      
      // Save to backend
      try {
        await fetch('/api/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid, item: look })
        })
      } catch (error) {
        console.error('Error saving liked item:', error)
      }
    }
  }

  const handleDownloadCollage = async () => {
    if (likedItems.length === 0) {
      alert('No has seleccionado ningún look favorito')
      return
    }

    try {
      const ids = likedItems.map(item => item.id).join(',')
      const response = await fetch(`/api/collage?ids=${ids}`)
      
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `faceflip-collage-${uid}.jpg`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        throw new Error('Error al generar el collage')
      }
    } catch (error) {
      console.error('Error downloading collage:', error)
      alert('Error al descargar el collage')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-rose-50 to-pink-50">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center p-8">
            <Loader2 className="w-12 h-12 animate-spin text-rose-500 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Cargando tus looks...</h3>
            <p className="text-sm text-gray-600 text-center">
              Estamos preparando tus outfits personalizados
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-rose-50 to-pink-50">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center p-8">
            <h3 className="text-lg font-semibold mb-2 text-red-600">Error</h3>
            <p className="text-sm text-gray-600 text-center mb-4">{error}</p>
            <Button onClick={() => window.location.href = '/'}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Volver al inicio
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-pink-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <Button 
            variant="ghost" 
            onClick={() => window.location.href = '/'}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
          
          <h1 className="text-2xl font-bold text-gray-900">FaceFlip</h1>
          
          <div className="w-20" /> {/* Spacer for alignment */}
        </div>

        {/* Main Content */}
        <div className="flex flex-col items-center">
          <SwipeDeck
            looks={looks}
            uid={uid || ''}
            onSwipe={handleSwipe}
            onDownloadCollage={handleDownloadCollage}
          />
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <p className="text-sm text-gray-500">
            Desliza a la derecha para guardar tus favoritos
          </p>
        </div>
      </div>
    </div>
  )
}

export default function SwipePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-rose-50 to-pink-50">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando tus looks...</p>
        </div>
      </div>
    }>
      <SwipeContent />
    </Suspense>
  )
}