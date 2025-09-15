'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Heart, X, Download, Share2, Crown } from 'lucide-react'
import PaywallModal from './PaywallModal'
import PurchaseButton from './PurchaseButton'
import { useSubscription } from '@/hooks/useSubscription'
import { useIsMobile } from '@/hooks/use-mobile'
import { useTouchGestures } from '@/hooks/use-touch-gestures'
import { useNetworkStatus } from '@/hooks/use-network-status'
import { useOffline } from '@/hooks/use-offline'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { NetworkStatusIndicator } from '@/components/NetworkStatusIndicator'
import { OfflineStatus } from '@/components/OfflineStatus'

interface Look {
  id: string
  desc: string
  keywords: string
  commission: number
  imageUrl: string
  affiliateUrl: string
}

interface UsageLimits {
  dailySwipes: number
  maxDailySwipes: number
  canSwipe: boolean
  resetsAt: Date
}

interface SwipeDeckProps {
  looks: Look[]
  uid: string
  userId?: string
  onSwipe: (direction: string, look: Look) => void
  onDownloadCollage?: () => void
}

export default function SwipeDeck({ looks, uid, userId, onSwipe, onDownloadCollage }: SwipeDeckProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAd, setShowAd] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [showPaywall, setShowPaywall] = useState(false)
  const [usageLimits, setUsageLimits] = useState<UsageLimits | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [imageLoading, setImageLoading] = useState<Record<string, boolean>>({})
  const cardRef = useRef<HTMLDivElement>(null)
  const { isPro } = useSubscription()
  const isMobile = useIsMobile()
  const { isOnline, isSlowConnection } = useNetworkStatus()
  const { saveOfflineSwipe, pendingActions, isOfflineCapable } = useOffline()
  
  const canSwipe = currentIndex < looks.length && (usageLimits?.canSwipe ?? true)
  const currentLook = looks[currentIndex]

  // Touch gesture handlers for mobile
  const { attachListeners } = useTouchGestures({
    onSwipeLeft: () => {
      if (canSwipe && !isLoading && isMobile) {
        handleSwipe('left')
      }
    },
    onSwipeRight: () => {
      if (canSwipe && !isLoading && isMobile) {
        handleSwipe('right')
      }
    },
    threshold: 80, // Increased threshold for more deliberate swipes
    preventScroll: true
  })

  // Load usage limits on component mount
  useEffect(() => {
    const loadUsageLimits = async () => {
      try {
        const response = await fetch(`/api/swipe?uid=${uid}`)
        if (response.ok) {
          const data = await response.json()
          setUsageLimits(data.usageLimits)
        }
      } catch (error) {
        console.error('Error loading usage limits:', error)
      }
    }
    
    loadUsageLimits()
  }, [uid])

  // Attach touch listeners for mobile
  useEffect(() => {
    if (isMobile && cardRef.current) {
      const cleanup = attachListeners(cardRef.current)
      return cleanup
    }
  }, [isMobile, attachListeners, currentIndex])

  // Preload images for better mobile experience
  useEffect(() => {
    const preloadImages = () => {
      // Preload current and next 2 images
      const imagesToPreload = looks.slice(currentIndex, currentIndex + 3)
      
      imagesToPreload.forEach((look) => {
        if (!imageLoading[look.id]) {
          setImageLoading(prev => ({ ...prev, [look.id]: true }))
          
          const img = new Image()
          img.onload = () => {
            setImageLoading(prev => ({ ...prev, [look.id]: false }))
          }
          img.onerror = () => {
            setImageLoading(prev => ({ ...prev, [look.id]: false }))
          }
          img.src = look.imageUrl
        }
      })
    }

    preloadImages()
  }, [currentIndex, looks, imageLoading])

  // Show ad after 4th card (only for non-Pro users)
  useEffect(() => {
    if (currentIndex === 4 && !isPro) {
      setShowAd(true)
      const timer = setTimeout(() => setShowAd(false), 5000)
      return () => clearTimeout(timer)
    }
  }, [currentIndex, isPro])

  const handleDragStart = (event: any) => {
    setIsDragging(true)
    const clientX = event.clientX || (event.touches && event.touches[0]?.clientX) || 0
    const clientY = event.clientY || (event.touches && event.touches[0]?.clientY) || 0
    setDragStart({ x: clientX, y: clientY })
  }

  const handleDrag = (event: any) => {
    if (!isDragging) return
    
    const clientX = event.clientX || (event.touches && event.touches[0]?.clientX) || 0
    const clientY = event.clientY || (event.touches && event.touches[0]?.clientY) || 0
    
    const deltaX = clientX - dragStart.x
    const deltaY = clientY - dragStart.y
    
    setDragOffset({ x: deltaX, y: deltaY })
  }

  const handleDragEnd = () => {
    if (!isDragging) return
    
    // Adjust threshold based on device type
    const threshold = isMobile ? 80 : 100
    const { x: deltaX } = dragOffset
    
    if (Math.abs(deltaX) > threshold) {
      const direction = deltaX > 0 ? 'right' : 'left'
      handleSwipe(direction)
    }
    
    setIsDragging(false)
    setDragOffset({ x: 0, y: 0 })
  }

  const handleSwipe = async (direction: string) => {
    if (!currentLook || isLoading) return
    
    // Handle offline mode
    if (!isOnline && isOfflineCapable) {
      try {
        await saveOfflineSwipe(direction, currentLook, uid)
        // Still call the callback and move to next card for UX
        onSwipe(direction, currentLook)
        setCurrentIndex(currentIndex + 1)
        return
      } catch (error) {
        console.error('Failed to save offline swipe:', error)
        return
      }
    } else if (!isOnline) {
      // No offline capability, just return
      return
    }
    
    setIsLoading(true)
    
    try {
      // Add timeout for slow connections
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), isSlowConnection ? 10000 : 5000)
      
      const response = await fetch('/api/swipe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          direction,
          look: currentLook,
          uid
        }),
        signal: controller.signal
      })

      clearTimeout(timeoutId)
      const data = await response.json()

      if (response.status === 429 && data.code === 'DAILY_LIMIT_REACHED') {
        // Show paywall modal
        setUsageLimits(data.usageLimits)
        setShowPaywall(true)
        return
      }

      if (response.ok) {
        // Update usage limits
        setUsageLimits(data.usageLimits)
        
        // Call original onSwipe callback
        onSwipe(direction, currentLook)
        setCurrentIndex(currentIndex + 1)
      } else {
        console.error('Error swiping:', data.error)
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.error('Request timed out')
      } else {
        console.error('Error swiping:', error)
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleButtonClick = (direction: string) => {
    if (canSwipe && !isLoading) {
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
    <div className={`w-full mx-auto ${isMobile ? 'max-w-full px-4' : 'max-w-sm'}`}>
      {/* Network Status and Offline Indicators */}
      {(!isOnline || isSlowConnection || pendingActions > 0) && (
        <div className="mb-4 space-y-2">
          {(!isOnline || isSlowConnection) && (
            <NetworkStatusIndicator showDetails={isSlowConnection} />
          )}
          {(pendingActions > 0 || !isOnline) && (
            <OfflineStatus compact={isMobile} showDetails={!isMobile} />
          )}
        </div>
      )}

      {/* Ad Slot - Only show for non-Pro users */}
      {showAd && !isPro && (
        <Card className="mb-4 bg-yellow-50 border-yellow-200">
          <CardContent className={`${isMobile ? 'p-3' : 'p-4'}`}>
            <div className="text-center">
              <p className="text-sm text-yellow-800 mb-2">Publicidad</p>
              <div className={`bg-gray-200 rounded flex items-center justify-center ${isMobile ? 'h-16' : 'h-20'}`}>
                <span className="text-gray-500 text-sm">Espacio publicitario</span>
              </div>
              <div className="mt-2">
                <button 
                  onClick={() => setShowPaywall(true)}
                  className="text-xs text-yellow-700 hover:text-yellow-800 underline"
                >
                  Eliminar anuncios con Pro
                </button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Counter and Usage Limits */}
      <div className={`text-center mb-4 space-y-1 ${isMobile ? 'mb-3' : 'mb-4'}`}>
        <span className={`text-gray-500 ${isMobile ? 'text-xs' : 'text-sm'}`}>
          {currentIndex + 1} / {looks.length}
        </span>
        {usageLimits && usageLimits.maxDailySwipes !== -1 && (
          <div className={`flex items-center justify-center gap-2 ${isMobile ? 'text-xs' : 'text-xs'}`}>
            <span className={`${usageLimits.canSwipe ? 'text-green-600' : 'text-red-600'}`}>
              {usageLimits.dailySwipes} / {usageLimits.maxDailySwipes} swipes hoy
            </span>
            {!usageLimits.canSwipe && (
              <Button
                size="sm"
                variant="outline"
                className={`h-6 px-2 text-xs border-amber-500 text-amber-600 hover:bg-amber-50 ${isMobile ? 'h-5 px-1' : ''}`}
                onClick={() => setShowPaywall(true)}
              >
                <Crown className={`mr-1 ${isMobile ? 'w-2 h-2' : 'w-3 h-3'}`} />
                Pro
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Tinder Cards */}
      <div className={`relative mb-4 ${isMobile ? 'h-[70vh] max-h-96' : 'h-96'}`}>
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
              className={`absolute w-full h-full z-20 ${isMobile ? 'touch-pan-y' : 'cursor-grab active:cursor-grabbing'}`}
              style={{
                x: dragOffset.x,
                y: dragOffset.y,
                rotate: getRotation(),
                opacity: getOpacity()
              }}
              drag={isMobile ? false : "x"} // Disable framer-motion drag on mobile, use touch gestures instead
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragStart={!isMobile ? handleDragStart : undefined}
              onDrag={!isMobile ? handleDrag : undefined}
              onDragEnd={!isMobile ? handleDragEnd : undefined}
              whileTap={{ scale: isMobile ? 0.98 : 1.02 }}
              exit={{ 
                x: dragOffset.x > 0 ? 400 : -400,
                opacity: 0,
                transition: { duration: 0.3 }
              }}
            >
              <Card className="w-full h-full shadow-lg">
                <CardContent className="p-0 h-full">
                  <div className="relative h-full">
                    {/* Loading indicator for images */}
                    {imageLoading[currentLook.id] && (
                      <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-10">
                        <LoadingIndicator 
                          size={isMobile ? "md" : "lg"} 
                          message={isSlowConnection ? "Cargando imagen..." : undefined}
                        />
                      </div>
                    )}
                    
                    <img
                      src={currentLook.imageUrl}
                      alt={currentLook.desc}
                      className="w-full h-full object-cover"
                      onLoad={() => setImageLoading(prev => ({ ...prev, [currentLook.id]: false }))}
                      onError={() => setImageLoading(prev => ({ ...prev, [currentLook.id]: false }))}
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
                    
                    <div className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent ${isMobile ? 'p-3' : 'p-4'}`}>
                      <h3 className={`text-white font-semibold mb-1 ${isMobile ? 'text-sm' : 'text-base'}`}>
                        {currentLook.desc}
                      </h3>
                      <p className={`text-white/80 mb-3 ${isMobile ? 'text-xs' : 'text-sm'}`}>
                        {currentLook.keywords}
                      </p>
                      <div className={`flex justify-between items-center ${isMobile ? 'flex-col gap-2' : ''}`}>
                        <div className={`text-white/60 ${isMobile ? 'text-xs order-2' : 'text-xs'}`}>
                          Comisión: {(currentLook.commission * 100).toFixed(1)}%
                        </div>
                        <PurchaseButton
                          lookId={currentLook.id}
                          affiliateUrl={currentLook.affiliateUrl}
                          commission={currentLook.commission}
                          sessionId={uid}
                          userId={userId}
                          size={isMobile ? "xs" : "sm"}
                          variant="outline"
                          className={`bg-white/10 border-white/20 text-white hover:bg-white/20 ${isMobile ? 'order-1 text-xs px-2 py-1' : ''}`}
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action Buttons */}
      <div className={`flex justify-center gap-4 ${isMobile ? 'gap-6' : 'gap-4'}`}>
        <Button
          variant="outline"
          size="lg"
          className={`rounded-full border-red-500 text-red-500 hover:bg-red-50 active:scale-95 transition-transform ${
            isMobile ? 'w-14 h-14 touch-manipulation' : 'w-16 h-16'
          }`}
          onClick={() => handleButtonClick('left')}
          disabled={!canSwipe || isLoading || !isOnline}
        >
          {isLoading ? (
            <LoadingIndicator size="sm" variant="spinner" className="border-red-500 border-t-transparent" />
          ) : (
            <X className={isMobile ? "w-6 h-6" : "w-8 h-8"} />
          )}
        </Button>
        
        <Button
          variant="outline"
          size="lg"
          className={`rounded-full border-green-500 text-green-500 hover:bg-green-50 active:scale-95 transition-transform ${
            isMobile ? 'w-14 h-14 touch-manipulation' : 'w-16 h-16'
          }`}
          onClick={() => handleButtonClick('right')}
          disabled={!canSwipe || isLoading || !isOnline}
        >
          {isLoading ? (
            <LoadingIndicator size="sm" variant="spinner" className="border-green-500 border-t-transparent" />
          ) : (
            <Heart className={isMobile ? "w-6 h-6" : "w-8 h-8"} />
          )}
        </Button>
      </div>

      {/* Action Labels */}
      <div className={`flex justify-between mt-2 ${isMobile ? 'px-6' : 'px-8'}`}>
        <span className={`text-gray-500 ${isMobile ? 'text-xs' : 'text-sm'}`}>No me gusta</span>
        <span className={`text-gray-500 ${isMobile ? 'text-xs' : 'text-sm'}`}>Me gusta</span>
      </div>

      {/* Mobile swipe hint */}
      {isMobile && (
        <div className="text-center mt-2">
          <span className="text-xs text-gray-400">Desliza o toca los botones</span>
        </div>
      )}

      {/* Share Button */}
      <div className={`flex justify-center ${isMobile ? 'mt-3' : 'mt-4'}`}>
        <Button variant="ghost" size={isMobile ? "xs" : "sm"} className="touch-manipulation">
          <Share2 className={`mr-2 ${isMobile ? 'w-3 h-3' : 'w-4 h-4'}`} />
          <span className={isMobile ? 'text-xs' : 'text-sm'}>Compartir</span>
        </Button>
      </div>

      {/* Paywall Modal */}
      {usageLimits && (
        <PaywallModal
          isOpen={showPaywall}
          onClose={() => setShowPaywall(false)}
          dailySwipes={usageLimits.dailySwipes}
          maxDailySwipes={usageLimits.maxDailySwipes}
          resetsAt={new Date(usageLimits.resetsAt)}
        />
      )}
    </div>
  )
}