'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import WebcamCapture from '@/components/WebcamCapture'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AuthButton } from '@/components/auth/AuthButton'
import { Loader2, Sparkles, Shirt, Zap, AlertCircle } from 'lucide-react'

export default function Home() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [debugInfo, setDebugInfo] = useState<any>(null)
  const router = useRouter()

  const handleCapture = async (imageData: string) => {
    setIsLoading(true)
    setError(null)
    setDebugInfo(null)
    
    try {
      console.log('Iniciando captura...')
      
      // Convert base64 to blob
      const response = await fetch(imageData)
      const blob = await response.blob()
      
      console.log('Blob creado, tamaño:', blob.size, 'bytes')
      
      // Send to API
      const apiResponse = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'image/jpeg'
        },
        body: blob
      })

      console.log('API Response status:', apiResponse.status)

      if (!apiResponse.ok) {
        const errorText = await apiResponse.text()
        console.error('API Error:', errorText)
        throw new Error(`Error al generar los looks: ${apiResponse.status}`)
      }

      const data = await apiResponse.json()
      console.log('API Response data:', data)
      
      setDebugInfo(data) // Guardar info para debug
      
      if (data.ok && data.uid) {
        console.log('Redirigiendo a /swipe?id=', data.uid)
        router.push(`/swipe?id=${data.uid}`)
      } else {
        throw new Error('Respuesta inválida del servidor')
      }
    } catch (error) {
      console.error('Error:', error)
      setError(error instanceof Error ? error.message : 'Hubo un error al procesar tu imagen')
    } finally {
      setIsLoading(false)
    }
  }

  const handleFileUpload = async (file: File) => {
    setIsLoading(true)
    setError(null)
    setDebugInfo(null)
    
    try {
      console.log('Iniciando upload de archivo...')
      console.log('Archivo:', file.name, 'tamaño:', file.size, 'tipo:', file.type)
      
      const formData = new FormData()
      formData.append('image', file)

      const apiResponse = await fetch('/api/generate', {
        method: 'POST',
        body: formData
      })

      console.log('API Response status:', apiResponse.status)

      if (!apiResponse.ok) {
        const errorText = await apiResponse.text()
        console.error('API Error:', errorText)
        throw new Error(`Error al generar los looks: ${apiResponse.status}`)
      }

      const data = await apiResponse.json()
      console.log('API Response data:', data)
      
      setDebugInfo(data) // Guardar info para debug
      
      if (data.ok && data.uid) {
        console.log('Redirigiendo a /swipe?id=', data.uid)
        router.push(`/swipe?id=${data.uid}`)
      } else {
        throw new Error('Respuesta inválida del servidor')
      }
    } catch (error) {
      console.error('Error:', error)
      setError(error instanceof Error ? error.message : 'Hubo un error al procesar tu imagen')
    } finally {
      setIsLoading(false)
    }
  }

  const retryCapture = () => {
    setError(null)
    setDebugInfo(null)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-rose-50 to-pink-50">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center p-8">
            <Loader2 className="w-12 h-12 animate-spin text-rose-500 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Generando tus looks...</h3>
            <p className="text-sm text-gray-600 text-center">
              Estamos creando outfits personalizados para ti. Esto puede tardar unos segundos.
            </p>
            <div className="mt-4 text-xs text-gray-500 text-center">
              <p>Procesando con n8n...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-pink-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div className="text-center flex-1">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              FaceFlip
            </h1>
            <p className="text-lg text-gray-600">
              Descubre tu estilo con IA
            </p>
          </div>
          <div className="absolute top-4 right-4">
            <AuthButton />
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <Card className="mb-6 border-red-200 bg-red-50">
            <CardContent className="p-4">
              <div className="flex items-start space-x-3">
                <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-medium text-red-800 mb-1">Error</h4>
                  <p className="text-sm text-red-700 mb-3">{error}</p>
                  <Button onClick={retryCapture} size="sm" variant="outline">
                    Intentar de nuevo
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Debug Info (solo en desarrollo) */}
        {debugInfo && process.env.NODE_ENV === 'development' && (
          <Card className="mb-6 border-blue-200 bg-blue-50">
            <CardContent className="p-4">
              <h4 className="font-medium text-blue-800 mb-2">Debug Information</h4>
              <pre className="text-xs text-blue-700 overflow-auto max-h-40">
                {JSON.stringify(debugInfo, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )}

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <Card className="text-center">
            <CardHeader>
              <Sparkles className="w-8 h-8 mx-auto text-rose-500" />
              <CardTitle className="text-lg">IA Avanzada</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">
                Nuestra inteligencia artificial genera looks únicos basados en tu estilo
              </p>
            </CardContent>
          </Card>

          <Card className="text-center">
            <CardHeader>
              <Shirt className="w-8 h-8 mx-auto text-rose-500" />
              <CardTitle className="text-lg">Prueba Virtual</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">
                Visualiza cómo te quedarían diferentes prendas antes de comprar
              </p>
            </CardContent>
          </Card>

          <Card className="text-center">
            <CardHeader>
              <Zap className="w-8 h-8 mx-auto text-rose-500" />
              <CardTitle className="text-lg">Rápido y Fácil</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">
                Obtén resultados en segundos con solo una selfie
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Capture Area */}
        <div className="flex justify-center mb-8">
          <WebcamCapture 
            onCapture={handleCapture}
            onFileUpload={handleFileUpload}
          />
        </div>

        {/* Status */}
        <div className="text-center mb-4">
          <p className="text-sm text-gray-500">
            n8n Status: {process.env.N8N_WEBHOOK_URL ? 'Configurado' : 'No configurado'}
          </p>
        </div>

        {/* CTA */}
        <div className="text-center">
          <p className="text-sm text-gray-500 mb-4">
            ¿Listo para descubrir tu próximo look favorito?
          </p>
          <Button 
            onClick={() => document.querySelector('button')?.click()}
            className="bg-rose-500 hover:bg-rose-600"
          >
            Comenzar Ahora
          </Button>
        </div>
      </div>
    </div>
  )
}