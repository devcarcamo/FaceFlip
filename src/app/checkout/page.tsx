'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Crown, Star, Check, ArrowLeft } from 'lucide-react'

function CheckoutContent() {
  const searchParams = useSearchParams()
  const uid = searchParams.get('uid')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const proFeatures = [
    'Looks ilimitados',
    'Sin marca de agua',
    'Informe mensual de tendencias',
    'Descargas en alta calidad',
    'Soporte prioritario',
    'Acceso anticipado a nuevas funciones'
  ]

  const handleCheckout = async () => {
    if (!uid) {
      setError('ID de sesión no válido')
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/stripe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid })
      })

      const data = await response.json()

      if (data.url) {
        window.location.href = data.url
      } else {
        throw new Error('Error al crear la sesión de pago')
      }
    } catch (error) {
      console.error('Checkout error:', error)
      setError('Error al procesar el pago. Por favor, intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-pink-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center mb-8">
          <Button 
            variant="ghost" 
            onClick={() => window.location.href = '/'}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
        </div>

        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              FaceFlip Pro
            </h1>
            <p className="text-xl text-gray-600">
              Desbloquea todo el potencial de tu estilo
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Free Plan */}
            <Card className="relative">
              <CardHeader>
                <CardTitle className="text-center">Plan Gratis</CardTitle>
                <div className="text-center">
                  <span className="text-3xl font-bold">€0</span>
                  <span className="text-gray-500">/mes</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center text-sm">
                    <Check className="w-4 h-4 text-green-500 mr-2" />
                    <span>5 looks por sesión</span>
                  </div>
                  <div className="flex items-center text-sm">
                    <Check className="w-4 h-4 text-green-500 mr-2" />
                    <span>Descarga básica de collages</span>
                  </div>
                  <div className="flex items-center text-sm">
                    <Check className="w-4 h-4 text-green-500 mr-2" />
                    <span>Con marca de agua</span>
                  </div>
                </div>
                <Button variant="outline" className="w-full" disabled>
                  Plan Actual
                </Button>
              </CardContent>
            </Card>

            {/* Pro Plan */}
            <Card className="relative border-rose-500 border-2">
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-rose-500 text-white">
                  <Crown className="w-3 h-3 mr-1" />
                  POPULAR
                </Badge>
              </div>
              <CardHeader>
                <CardTitle className="text-center flex items-center justify-center">
                  <Star className="w-5 h-5 text-rose-500 mr-2" />
                  Plan Pro
                </CardTitle>
                <div className="text-center">
                  <span className="text-3xl font-bold">€9.99</span>
                  <span className="text-gray-500">/mes</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  {proFeatures.map((feature, index) => (
                    <div key={index} className="flex items-center text-sm">
                      <Check className="w-4 h-4 text-green-500 mr-2" />
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>
                
                {error && (
                  <div className="text-red-500 text-sm text-center p-2 bg-red-50 rounded">
                    {error}
                  </div>
                )}
                
                <Button 
                  className="w-full bg-rose-500 hover:bg-rose-600"
                  onClick={handleCheckout}
                  disabled={loading}
                >
                  {loading ? 'Procesando...' : 'Suscribirse Ahora'}
                </Button>
                
                <p className="text-xs text-gray-500 text-center">
                  Cancela en cualquier momento
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Features Grid */}
          <div className="mt-12 grid md:grid-cols-3 gap-6">
            <Card className="text-center">
              <CardContent className="pt-6">
                <Crown className="w-8 h-8 mx-auto text-rose-500 mb-3" />
                <h3 className="font-semibold mb-2">Looks Ilimitados</h3>
                <p className="text-sm text-gray-600">
                  Genera tantos looks como quieras sin restricciones
                </p>
              </CardContent>
            </Card>

            <Card className="text-center">
              <CardContent className="pt-6">
                <Star className="w-8 h-8 mx-auto text-rose-500 mb-3" />
                <h3 className="font-semibold mb-2">Sin Marca de Agua</h3>
                <p className="text-sm text-gray-600">
                  Descarga tus collages limpios y profesionales
                </p>
              </CardContent>
            </Card>

            <Card className="text-center">
              <CardContent className="pt-6">
                <Check className="w-8 h-8 mx-auto text-rose-500 mb-3" />
                <h3 className="font-semibold mb-2">Tendencias Personalizadas</h3>
                <p className="text-sm text-gray-600">
                  Recibe informes mensuales con las últimas tendencias para ti
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Security Note */}
          <div className="mt-8 text-center">
            <p className="text-sm text-gray-500">
              🔒 Pago seguro con Stripe. Cancela tu suscripción en cualquier momento.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-rose-50 to-pink-50">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando...</p>
        </div>
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  )
}