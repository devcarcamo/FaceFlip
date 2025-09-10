'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import WebcamCapture from '@/components/WebcamCapture'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, Sparkles, Shirt, Zap } from 'lucide-react'

export default function Home() {
  const [isLoading, setIsLoading] = useState(false)
  const [generatedUid, setGeneratedUid] = useState<string | null>(null)
  const router = useRouter()

  const handleCapture = async (imageData: string) => {
    setIsLoading(true)
    try {
      // Convert base64 to blob
      const response = await fetch(imageData)
      const blob = await response.blob()
      
      // Send to API
      const apiResponse = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'image/jpeg'
        },
        body: blob
      })

      if (!apiResponse.ok) {
        throw new Error('Error al generar los looks')
      }

      const data = await apiResponse.json()
      setGeneratedUid(data.uid)
      
      // Redirect to swipe page
      router.push(`/swipe?id=${data.uid}`)
    } catch (error) {
      console.error('Error:', error)
      alert('Hubo un error al procesar tu imagen. Por favor, intenta de nuevo.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleFileUpload = async (file: File) => {
    setIsLoading(true)
    try {
      const formData = new FormData()
      formData.append('image', file)

      const apiResponse = await fetch('/api/generate', {
        method: 'POST',
        body: formData
      })

      if (!apiResponse.ok) {
        throw new Error('Error al generar los looks')
      }

      const data = await apiResponse.json()
      setGeneratedUid(data.uid)
      
      // Redirect to swipe page
      router.push(`/swipe?id=${data.uid}`)
    } catch (error) {
      console.error('Error:', error)
      alert('Hubo un error al procesar tu imagen. Por favor, intenta de nuevo.')
    } finally {
      setIsLoading(false)
    }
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
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-pink-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            FaceFlip
          </h1>
          <p className="text-lg text-gray-600">
            Descubre tu estilo con IA
          </p>
        </div>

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