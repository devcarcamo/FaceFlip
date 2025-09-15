'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import SwipeDeck from '@/components/SwipeDeck'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Loader2, Download, ArrowLeft } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'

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
  const { user } = useAuth()
  const [looks, setLooks] = useState<Look[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [likedItems, setLikedItems] = useState<Look[]>([])

  useEffect(() => {
    if (!uid) {
      setError('ID de sesión no válido')
      setLoading(false)
      return
    }

    const fetchLooks = async () => {
      try {
        // Get data from KV storage (Vercel KV in production)
        const { kvStore } = await import('@/lib/kv')
        const roomData = await kvStore.hget(`room:${uid}`)
        
        if (roomData && roomData.looks) {
          setLooks(roomData.looks)
        } else {
          // Si no hay datos en KV, usar datos de ejemplo
          const exampleLooks: Look[] = [
            {
              id: "example-1",
              desc: "Vestido floral verano",
              keywords: "vestido,floral,verano",
              commission: 0.10,
              imageUrl: "https://via.placeholder.com/512x896/ff00ff/ffffff?text=Vestido+Floral",
              affiliateUrl: "https://example.com/vestido"
            },
            {
              id: "example-2",
              desc: "Jeans boyfriend + camiseta",
              keywords: "jeans,boyfriend,camiseta,casual",
              commission: 0.08,
              imageUrl: "https://via.placeholder.com/512x896/0000ff/ffffff?text=Jeans+Boyfriend",
              affiliateUrl: "https://example.com/jeans"
            },
            {
              id: "example-3",
              desc: "Blazer negro + camisa blanca",
              keywords: "blazer,negro,camisa,formal",
              commission: 0.12,
              imageUrl: "https://via.placeholder.com/512x896/000000/ffffff?text=Blazer+Formal",
              affiliateUrl: "https://example.com/blazer"
            },
            {
              id: "example-4",
              desc: "Falda plisada + top básico",
              keywords: "falda,plisada,top,basico",
              commission: 0.09,
              imageUrl: "https://via.placeholder.com/512x896/ffff00/000000?text=Falda+Plisada",
              affiliateUrl: "https://example.com/falda"
            },
            {
              id: "example-5",
              desc: "Conjunto deportivo elegante",
              keywords: "deportivo,elegante,comodo",
              commission: 0.11,
              imageUrl: "https://via.placeholder.com/512x896/00ffff/000000?text=Deportivo+Elegante",
              affiliateUrl: "https://example.com/deportivo"
            }
          ]
          setLooks(exampleLooks)
        }
      } catch (err) {
        console.error('Error fetching looks:', err)
        setError('Error al cargar los looks')
      } finally {
        setLoading(false)
      }
    }

    fetchLooks()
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

        {/* Debug Info (solo para desarrollo) */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mb-4 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Debug:</strong> UID: {uid} | Looks: {looks.length} | 
              n8n URL: {process.env.N8N_WEBHOOK_URL || 'No configurada'}
            </p>
          </div>
        )}

        {/* Main Content */}
        <div className="flex flex-col items-center">
          <SwipeDeck
            looks={looks}
            uid={uid || ''}
            userId={user?.id}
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