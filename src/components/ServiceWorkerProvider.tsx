'use client'

import { useEffect, useState } from 'react'
import { serviceWorkerManager } from '@/lib/service-worker'
import { initOfflineStorage } from '@/lib/offline-storage'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { RefreshCw, X } from 'lucide-react'

interface ServiceWorkerProviderProps {
  children: React.ReactNode
}

export function ServiceWorkerProvider({ children }: ServiceWorkerProviderProps) {
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)

  useEffect(() => {
    const initializeOfflineFeatures = async () => {
      try {
        // Initialize offline storage
        await initOfflineStorage()
        
        // Register service worker
        const swStatus = await serviceWorkerManager.register()
        
        if (swStatus.isSupported) {
          console.log('Service Worker registered successfully')
          
          // Listen for updates
          serviceWorkerManager.on('update-available', () => {
            setShowUpdatePrompt(true)
          })
        }
        
        setIsInitialized(true)
      } catch (error) {
        console.error('Failed to initialize offline features:', error)
        setIsInitialized(true) // Still allow app to work
      }
    }

    initializeOfflineFeatures()

    return () => {
      // Cleanup listeners
      serviceWorkerManager.off('update-available', () => {})
    }
  }, [])

  const handleUpdate = async () => {
    try {
      await serviceWorkerManager.update()
      window.location.reload()
    } catch (error) {
      console.error('Failed to update service worker:', error)
    }
  }

  const handleDismissUpdate = () => {
    setShowUpdatePrompt(false)
  }

  if (!isInitialized) {
    // Show loading state while initializing
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-500" />
          <p className="text-gray-600">Inicializando aplicación...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {children}
      
      {/* Update Prompt */}
      {showUpdatePrompt && (
        <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-96">
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="font-medium text-blue-900 mb-1">
                    Nueva versión disponible
                  </h3>
                  <p className="text-sm text-blue-700 mb-3">
                    Hay una nueva versión de FaceFlip disponible con mejoras y correcciones.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleUpdate}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      <RefreshCw className="w-3 h-3 mr-1" />
                      Actualizar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleDismissUpdate}
                      className="border-blue-300 text-blue-700 hover:bg-blue-100"
                    >
                      Más tarde
                    </Button>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleDismissUpdate}
                  className="text-blue-700 hover:bg-blue-100 p-1 h-auto"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}