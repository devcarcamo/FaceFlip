'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Crown, Heart, Zap, Star, Clock } from 'lucide-react'

interface PaywallModalProps {
  isOpen: boolean
  onClose: () => void
  dailySwipes: number
  maxDailySwipes: number
  resetsAt: Date
}

export default function PaywallModal({ 
  isOpen, 
  onClose, 
  dailySwipes, 
  maxDailySwipes, 
  resetsAt 
}: PaywallModalProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handleUpgrade = async () => {
    setIsLoading(true)
    try {
      // Redirect to Stripe checkout
      const response = await fetch('/api/stripe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (response.ok) {
        const { url } = await response.json()
        window.location.href = url
      } else {
        console.error('Error creating checkout session')
      }
    } catch (error) {
      console.error('Error upgrading to Pro:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const getTimeUntilReset = () => {
    const now = new Date()
    const diff = resetsAt.getTime() - now.getTime()
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`
    }
    return `${minutes}m`
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-center">
            <Crown className="w-5 h-5 text-amber-500" />
            ¡Límite diario alcanzado!
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Usage Stats */}
          <Card className="bg-gray-50">
            <CardContent className="p-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">
                  {dailySwipes} / {maxDailySwipes}
                </div>
                <p className="text-sm text-gray-600">swipes utilizados hoy</p>
                <div className="flex items-center justify-center gap-1 mt-2 text-xs text-gray-500">
                  <Clock className="w-3 h-3" />
                  Se reinicia en {getTimeUntilReset()}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pro Benefits */}
          <div className="space-y-3">
            <h3 className="font-semibold text-center">
              Desbloquea FaceFlip Pro por solo 9,99€/mes
            </h3>
            
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-sm">
                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <Heart className="w-4 h-4 text-green-600" />
                </div>
                <span>Swipes ilimitados todos los días</span>
              </div>
              
              <div className="flex items-center gap-3 text-sm">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <Zap className="w-4 h-4 text-blue-600" />
                </div>
                <span>Sin anuncios, experiencia premium</span>
              </div>
              
              <div className="flex items-center gap-3 text-sm">
                <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                  <Star className="w-4 h-4 text-purple-600" />
                </div>
                <span>Acceso anticipado a nuevas tendencias</span>
              </div>
              
              <div className="flex items-center gap-3 text-sm">
                <div className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center">
                  <Crown className="w-4 h-4 text-amber-600" />
                </div>
                <span>Plantillas premium para collages</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            <Button 
              onClick={handleUpgrade}
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Procesando...
                </div>
              ) : (
                <>
                  <Crown className="w-4 h-4 mr-2" />
                  Actualizar a Pro - 9,99€/mes
                </>
              )}
            </Button>
            
            <Button 
              variant="outline" 
              onClick={onClose}
              className="w-full"
            >
              Continuar mañana
            </Button>
          </div>

          {/* Fine Print */}
          <p className="text-xs text-gray-500 text-center">
            Cancela en cualquier momento. Sin compromisos.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}