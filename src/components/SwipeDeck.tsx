'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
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
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const cardRef = useRef<HTMLDivElement>(null)
  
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

  const handleDragStart = (event: any) => {
    setIsDragging(true)
    setDragStart({ x: event.clientX, y: event.clientY })
  }

  const handleDrag = (event: any) => {
    if (!isDragging) return
    
    const deltaX = event.clientX - dragStart.x
    const deltaY = event.clientY - dragStart.y
    
    setDragOffset({ x: deltaX, y: deltaY })
  }

  const handleDragEnd = () => {
    if (!isDragging) return
    
    const threshold = 100 // Minimum distance to count as swipe
    const { x: deltaX } = dragOffset
    
    if (Math.abs(deltaX) > threshold) {
      const direction = deltaX > 0 ? 'right' : 'left'
      handleSwipe(direction)
    }
    
    setIsDragging(false)
    setDragOffset({ x: 0, y: 0 })
  }

  const handleSwipe = (direction: string) => {
    if (currentLook) {
      onSwipe(direction, currentLook)
      setCurrentIndex(currentIndex + 1)
    }
  }

  const handleButtonClick = (direction: string) => {
    if (canSwipe) {
      handleSwipe(direction)
    }
  }

  const getRotation = () => {
    if (!isDragging) return 0
    return dragOffset.x * 0.1 // Rotate based on horizontal drag
  }

  const getOpacity = () => {
    if (!isDragging) return 1
    const distance = Math.abs(dragOffset.x)
    return Math.max(0.3, 1 - distance / 300)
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
        {/* Background cards (stacked) */}
        {looks.slice(currentIndex + 1, currentIndex + 3).map((look, index) => (
          <div
            key={look.id}
            className="absolute w-full h-full transition-all duration-300"
            style={{
              zIndex: 10 - index,
              transform: `scale(${1 - index * 0.05}) translateY(${index * 8}px)`,
              opacity: 0.6 - index * 0.2
            }}
          >
            <Card className="w-full h-full">
              <CardContent className="p-0 h-full">
                <div className="relative h-full">
                  <img
                    src={look.imageUrl}
                    alt={look.desc}
                    className="w-full h-full object-cover blur-sm"
                  />
                  <div className="absolute inset-0 bg-black/30" />
                </div>
              </CardContent>
            </Card>
          </div>
        ))}

        {/* Current card (draggable) */}
        <AnimatePresence>
          {currentLook && (
            <motion.div
              ref={cardRef}
              className="absolute w-full h-full z-20 cursor-grab active:cursor-grabbing"
              style={{
                x: dragOffset.x,
                y: dragOffset.y,
                rotate: getRotation(),
                opacity: getOpacity()
              }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragStart={handleDragStart}
              onDrag={handleDrag}
              onDragEnd={handleDragEnd}
              whileTap={{ scale: 1.02 }}
              exit={{ 
                x: dragOffset.x > 0 ? 400 : -400,
                opacity: 0,
                transition: { duration: 0.3 }
              }}
            >
              <Card className="w-full h-full shadow-lg">
                <CardContent className="p-0 h-full">
                  <div className="relative h-full">
                    <img
                      src={currentLook.imageUrl}
                      alt={currentLook.desc}
                      className="w-full h-full object-cover"
                    />
                    
                    {/* Swipe indicators */}
                    {isDragging && Math.abs(dragOffset.x) > 50 && (
                      <div className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
                        dragOffset.x > 0 ? 'bg-green-500/20' : 'bg-red-500/20'
                      }`}>
                        <div className={`text-6xl font-bold ${
                          dragOffset.x > 0 ? 'text-green-500' : 'text-red-500'
                        }`}>
                          {dragOffset.x > 0 ? '♥' : '✕'}
                        </div>
                      </div>
                    )}
                    
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
                      <h3 className="text-white font-semibold mb-1">{currentLook.desc}</h3>
                      <p className="text-white/80 text-sm">{currentLook.keywords}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-center gap-4">
        <Button
          variant="outline"
          size="lg"
          className="rounded-full w-16 h-16 border-red-500 text-red-500 hover:bg-red-50"
          onClick={() => handleButtonClick('left')}
          disabled={!canSwipe}
        >
          <X className="w-8 h-8" />
        </Button>
        
        <Button
          variant="outline"
          size="lg"
          className="rounded-full w-16 h-16 border-green-500 text-green-500 hover:bg-green-50"
          onClick={() => handleButtonClick('right')}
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