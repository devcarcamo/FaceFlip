'use client'

import { useState, useEffect } from 'react'
import TinderCard from 'react-tinder-card'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Heart, X, Download, Share2 } from 'lucide-react'

interface Look {
  id: string
  desc: string
  keywords: string
  commission: number
  imageUrl: string
  affiliateUrl: string
}

interface SwipeDeckProps {
  looks: Look[]
  uid: string
  onSwipe: (direction: string, look: Look) => void
  onDownloadCollage?: () => void
}

export default function SwipeDeck({ looks, uid, onSwipe, onDownloadCollage }: SwipeDeckProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAd, setShowAd] = useState(false)
  
  const canSwipe = currentIndex < looks.length
  const currentLook = looks[currentIndex]

  // Show ad after 4th card
  useEffect(() => {
    if (currentIndex === 4) {
      setShowAd(true)
      const timer = setTimeout(() => setShowAd(false), 5000)
      return () => clearTimeout(timer)
    }
  }, [currentIndex])

  const swiped = (direction: string, lookToDelete: Look) => {
    onSwipe(direction, lookToDelete)
    setCurrentIndex(currentIndex + 1)
  }

  const outOfFrame = (name: string) => {
    console.log(`${name} left the screen!`)
  }

  const swipe = (dir: string) => {
    if (canSwipe) {
      // @ts-ignore - TinderCard types are not perfect
      document.querySelector(`#card-${currentLook.id}`)?.swipe(dir)
    }
  }

  if (looks.length === 0) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-500">No hay looks disponibles</p>
      </div>
    )
  }

  if (currentIndex >= looks.length) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <h3 className="text-xl font-semibold">¡Has visto todos los looks!</h3>
        <p className="text-gray-600 text-center">
          ¿Te gustaría descargar un collage con tus favoritos?
        </p>
        <div className="flex gap-2">
          {onDownloadCollage && (
            <Button onClick={onDownloadCollage}>
              <Download className="w-4 h-4 mr-2" />
              Descargar Collage
            </Button>
          )}
          <Button variant="outline" onClick={() => window.location.href = '/'}>
            Empezar de nuevo
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-sm mx-auto">
      {/* Ad Slot */}
      {showAd && (
        <Card className="mb-4 bg-yellow-50 border-yellow-200">
          <CardContent className="p-4">
            <div className="text-center">
              <p className="text-sm text-yellow-800 mb-2">Publicidad</p>
              <div className="bg-gray-200 h-20 rounded flex items-center justify-center">
                <span className="text-gray-500 text-sm">Espacio publicitario</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Counter */}
      <div className="text-center mb-4">
        <span className="text-sm text-gray-500">
          {currentIndex + 1} / {looks.length}
        </span>
      </div>

      {/* Tinder Cards */}
      <div className="relative h-96 mb-4">
        {looks.map((look, index) => (
          <TinderCard
            key={look.id}
            id={`card-${look.id}`}
            className={`absolute w-full h-full ${index === currentIndex ? 'z-10' : 'z-0'}`}
            onSwipe={(dir) => swiped(dir, look)}
            onCardLeftScreen={() => outOfFrame(look.id)}
            preventSwipe={['up', 'down']}
          >
            <Card className="w-full h-full cursor-pointer">
              <CardContent className="p-0 h-full">
                <div className="relative h-full">
                  <img
                    src={look.imageUrl}
                    alt={look.desc}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
                    <h3 className="text-white font-semibold mb-1">{look.desc}</h3>
                    <p className="text-white/80 text-sm">{look.keywords}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TinderCard>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="flex justify-center gap-4">
        <Button
          variant="outline"
          size="lg"
          className="rounded-full w-16 h-16 border-red-500 text-red-500 hover:bg-red-50"
          onClick={() => swipe('left')}
          disabled={!canSwipe}
        >
          <X className="w-8 h-8" />
        </Button>
        
        <Button
          variant="outline"
          size="lg"
          className="rounded-full w-16 h-16 border-green-500 text-green-500 hover:bg-green-50"
          onClick={() => swipe('right')}
          disabled={!canSwipe}
        >
          <Heart className="w-8 h-8" />
        </Button>
      </div>

      {/* Action Labels */}
      <div className="flex justify-between mt-2 px-8">
        <span className="text-sm text-gray-500">No me gusta</span>
        <span className="text-sm text-gray-500">Me gusta</span>
      </div>

      {/* Share Button */}
      <div className="flex justify-center mt-4">
        <Button variant="ghost" size="sm">
          <Share2 className="w-4 h-4 mr-2" />
          Compartir
        </Button>
      </div>
    </div>
  )
}