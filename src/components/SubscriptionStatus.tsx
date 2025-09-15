'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Crown, Calendar, CreditCard, ExternalLink } from 'lucide-react'
import { format } from 'date-fns'

interface SubscriptionStatus {
  isPro: boolean
  expiresAt?: Date
  cancelAtPeriodEnd: boolean
  stripeSubscriptionId?: string
  status?: string
}

interface SubscriptionStatusProps {
  userId: string
  className?: string
}

export default function SubscriptionStatus({ userId, className }: SubscriptionStatusProps) {
  const [status, setStatus] = useState<SubscriptionStatus | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isUpdating, setIsUpdating] = useState(false)

  useEffect(() => {
    loadSubscriptionStatus()
  }, [userId])

  const loadSubscriptionStatus = async () => {
    try {
      const response = await fetch(`/api/subscription/status?userId=${userId}`)
      if (response.ok) {
        const data = await response.json()
        setStatus(data.status)
      }
    } catch (error) {
      console.error('Error loading subscription status:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleManageSubscription = async () => {
    setIsUpdating(true)
    try {
      const response = await fetch('/api/subscription/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, returnUrl: window.location.href })
      })

      if (response.ok) {
        const { url } = await response.json()
        window.location.href = url
      }
    } catch (error) {
      console.error('Error opening customer portal:', error)
    } finally {
      setIsUpdating(false)
    }
  }  if 
(isLoading) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 border-2 border-gray-300 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-gray-600">Cargando estado de suscripción...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!status) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <p className="text-sm text-gray-600">No se pudo cargar el estado de suscripción</p>
        </CardContent>
      </Card>
    )
  }

  const getStatusBadge = () => {
    if (status.isPro) {
      if (status.cancelAtPeriodEnd) {
        return <Badge variant="outline" className="border-orange-500 text-orange-600">Cancelando</Badge>
      }
      return <Badge className="bg-green-500 hover:bg-green-600">Activo</Badge>
    }
    return <Badge variant="outline">Gratuito</Badge>
  }

  const getStatusText = () => {
    if (status.isPro) {
      if (status.cancelAtPeriodEnd) {
        return `Tu suscripción Pro se cancelará el ${format(new Date(status.expiresAt!), 'dd/MM/yyyy')}`
      }
      return `Tu suscripción Pro se renueva el ${format(new Date(status.expiresAt!), 'dd/MM/yyyy')}`
    }
    return 'Estás usando la versión gratuita de FaceFlip'
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          {status.isPro ? (
            <>
              <Crown className="w-5 h-5 text-amber-500" />
              FaceFlip Pro
            </>
          ) : (
            <>
              <CreditCard className="w-5 h-5 text-gray-500" />
              Plan Gratuito
            </>
          )}
          {getStatusBadge()}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3">
          <Calendar className="w-4 h-4 text-gray-500 mt-0.5" />
          <div className="text-sm text-gray-600">
            {getStatusText()}
          </div>
        </div>

        {status.isPro && (
          <div className="pt-2">
            <Button
              onClick={handleManageSubscription}
              disabled={isUpdating}
              variant="outline"
              size="sm"
              className="w-full"
            >
              {isUpdating ? (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                  Abriendo...
                </div>
              ) : (
                <>
                  <ExternalLink className="w-3 h-3 mr-2" />
                  Gestionar suscripción
                </>
              )}
            </Button>
          </div>
        )}

        {!status.isPro && (
          <div className="pt-2">
            <Button
              onClick={() => window.location.href = '/upgrade'}
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
              size="sm"
            >
              <Crown className="w-3 h-3 mr-2" />
              Actualizar a Pro
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}