'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Camera, RotateCcw, Upload } from 'lucide-react'

interface WebcamCaptureProps {
  onCapture: (imageData: string) => void
  onFileUpload?: (file: File) => void
}

export default function WebcamCapture({ onCapture, onFileUpload }: WebcamCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user')
  const [error, setError] = useState<string | null>(null)

  const startCamera = async () => {
    try {
      const constraints = {
        video: {
          width: { ideal: 512 },
          height: { ideal: 512 },
          facingMode
        }
      }
      
      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints)
      setStream(mediaStream)
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream
        setIsCameraActive(true)
        setError(null)
      }
    } catch (err) {
      console.error('Error accessing camera:', err)
      setError('No se pudo acceder a la cámara. Por favor, verifica los permisos.')
    }
  }

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop())
      setStream(null)
      setIsCameraActive(false)
    }
  }

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')

      if (ctx) {
        // Set canvas size to 512x512
        canvas.width = 512
        canvas.height = 512

        // Draw video frame to canvas, centered and cropped
        const videoAspect = video.videoWidth / video.videoHeight
        const canvasAspect = 1 // Square canvas

        let drawWidth, drawHeight, offsetX, offsetY

        if (videoAspect > canvasAspect) {
          // Video is wider than canvas
          drawHeight = canvas.height
          drawWidth = drawHeight * videoAspect
          offsetX = (canvas.width - drawWidth) / 2
          offsetY = 0
        } else {
          // Video is taller than canvas
          drawWidth = canvas.width
          drawHeight = drawWidth / videoAspect
          offsetX = 0
          offsetY = (canvas.height - drawHeight) / 2
        }

        ctx.drawImage(video, offsetX, offsetY, drawWidth, drawHeight)
        
        // Convert to JPEG with 90% quality
        const imageData = canvas.toDataURL('image/jpeg', 0.9)
        onCapture(imageData)
      }
    }
  }

  const switchCamera = () => {
    stopCamera()
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user')
    setTimeout(startCamera, 100)
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && onFileUpload) {
      onFileUpload(file)
    }
  }

  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [])

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="text-center">Captura tu selfie</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="text-red-500 text-sm text-center p-2 bg-red-50 rounded">
            {error}
          </div>
        )}

        <div className="relative aspect-square bg-gray-100 rounded-lg overflow-hidden">
          {isCameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Camera className="w-16 h-16 text-gray-400" />
            </div>
          )}
        </div>

        <canvas ref={canvasRef} className="hidden" />

        <div className="flex gap-2">
          {!isCameraActive ? (
            <Button onClick={startCamera} className="flex-1">
              <Camera className="w-4 h-4 mr-2" />
              Iniciar Cámara
            </Button>
          ) : (
            <>
              <Button onClick={captureImage} className="flex-1">
                <Camera className="w-4 h-4 mr-2" />
                Capturar
              </Button>
              <Button onClick={switchCamera} variant="outline" size="icon">
                <RotateCcw className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>

        <div className="relative">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
            id="file-upload"
          />
          <Button 
            variant="outline" 
            className="w-full"
            onClick={() => document.getElementById('file-upload')?.click()}
          >
            <Upload className="w-4 h-4 mr-2" />
            Subir Imagen
          </Button>
        </div>

        <p className="text-xs text-gray-500 text-center">
          Tu foto será procesada y eliminada en 24 horas según RGPD
        </p>
      </CardContent>
    </Card>
  )
}