'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { 
  Download, 
  Share2, 
  Instagram, 
  Facebook, 
  Twitter,
  Copy,
  Check,
  Crown,
  Loader2,
  Linkedin
} from 'lucide-react'
import { toast } from 'sonner'
import { 
  socialPlatforms as platformSpecs, 
  getSocialShareUrl, 
  getSharingTips,
  getRecommendedHashtags 
} from '@/lib/social-media'

interface SocialPlatform {
  id: string
  name: string
  icon: React.ReactNode
  color: string
  dimensions: { width: number; height: number }
  templateId: string
  isPremium: boolean
  category: string
}

interface SocialShareModalProps {
  isOpen: boolean
  onClose: () => void
  lookIds: string[]
  collageUrl?: string
  className?: string
}

// UI configuration for platforms
const platformUIConfig: Record<string, { icon: React.ReactNode; color: string }> = {
  'instagram-story': {
    icon: <Instagram className="w-5 h-5" />,
    color: 'bg-gradient-to-r from-purple-500 to-pink-500'
  },
  'instagram-post': {
    icon: <Instagram className="w-5 h-5" />,
    color: 'bg-gradient-to-r from-purple-500 to-pink-500'
  },
  'tiktok': {
    icon: <div className="w-5 h-5 bg-black rounded-full flex items-center justify-center text-white text-xs font-bold">T</div>,
    color: 'bg-black'
  },
  'facebook-post': {
    icon: <Facebook className="w-5 h-5" />,
    color: 'bg-blue-600'
  },
  'pinterest': {
    icon: <div className="w-5 h-5 bg-red-600 rounded-full flex items-center justify-center text-white text-xs font-bold">P</div>,
    color: 'bg-red-600'
  },
  'twitter': {
    icon: <Twitter className="w-5 h-5" />,
    color: 'bg-black'
  },
  'linkedin': {
    icon: <Linkedin className="w-5 h-5" />,
    color: 'bg-blue-700'
  }
}

// Convert platform specs to UI format
const socialPlatforms: SocialPlatform[] = Object.values(platformSpecs)
  .filter(spec => platformUIConfig[spec.id]) // Only show platforms with UI config
  .map(spec => ({
    id: spec.id,
    name: spec.name,
    icon: platformUIConfig[spec.id].icon,
    color: platformUIConfig[spec.id].color,
    dimensions: spec.dimensions,
    templateId: spec.templateId,
    isPremium: spec.isPremium,
    category: spec.category
  }))

export default function SocialShareModal({ 
  isOpen, 
  onClose, 
  lookIds, 
  collageUrl,
  className 
}: SocialShareModalProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedCollageUrl, setGeneratedCollageUrl] = useState<string | null>(null)
  const [isPro, setIsPro] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (isOpen) {
      checkProStatus()
    }
  }, [isOpen])

  const checkProStatus = async () => {
    try {
      const response = await fetch('/api/user/subscription')
      if (response.ok) {
        const data = await response.json()
        setIsPro(data.isPro)
      }
    } catch (error) {
      console.error('Error checking Pro status:', error)
    }
  }

  const generateCollage = async (platform: SocialPlatform) => {
    if (platform.isPremium && !isPro) {
      toast.error('Esta plantilla requiere FaceFlip Pro')
      return
    }

    setIsGenerating(true)
    setSelectedPlatform(platform)

    try {
      const response = await fetch(
        `/api/collage?ids=${lookIds.join(',')}&template=${platform.templateId}`
      )

      if (!response.ok) {
        if (response.status === 403) {
          toast.error('Esta plantilla requiere FaceFlip Pro')
          return
        }
        throw new Error('Error generando collage')
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      setGeneratedCollageUrl(url)

    } catch (error) {
      console.error('Error generating collage:', error)
      toast.error('Error generando el collage')
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadCollage = () => {
    if (!generatedCollageUrl || !selectedPlatform) return

    const link = document.createElement('a')
    link.href = generatedCollageUrl
    link.download = `faceflip-${selectedPlatform.id}-${Date.now()}.jpg`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    toast.success('Collage descargado')
  }

  const shareToSocial = (platform: SocialPlatform) => {
    const hashtags = getRecommendedHashtags(platform.id).join(' ')
    const text = `¡Mira mis looks favoritos de FaceFlip! 💫 ${hashtags}`
    const url = window.location.origin

    const shareUrl = getSocialShareUrl(platform.id, text, url)
    
    if (!shareUrl) {
      // Platforms that don't support direct URL sharing
      if (platform.id.includes('instagram') || platform.id === 'tiktok') {
        toast.info('Descarga la imagen y compártela en la app')
      } else {
        copyToClipboard(text + ' ' + url)
      }
      return
    }

    window.open(shareUrl, '_blank', 'width=600,height=400')
  }

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success('Copiado al portapapeles')
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      toast.error('Error copiando al portapapeles')
    }
  }

  const resetModal = () => {
    setSelectedPlatform(null)
    setGeneratedCollageUrl(null)
    setIsGenerating(false)
    if (generatedCollageUrl) {
      URL.revokeObjectURL(generatedCollageUrl)
    }
  }

  const handleClose = () => {
    resetModal()
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className={`max-w-2xl max-h-[90vh] overflow-y-auto ${className}`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="w-5 h-5" />
            Compartir en Redes Sociales
          </DialogTitle>
        </DialogHeader>

        {!selectedPlatform ? (
          <div className="space-y-6">
            <div className="text-center">
              <p className="text-gray-600 mb-4">
                Selecciona la red social donde quieres compartir tu collage
              </p>
              {!isPro && (
                <Badge variant="outline" className="border-amber-500 text-amber-600">
                  <Crown className="w-3 h-3 mr-1" />
                  Plantillas premium disponibles con Pro
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              {socialPlatforms.map((platform) => (
                <Card 
                  key={platform.id}
                  className={`cursor-pointer transition-all hover:shadow-md ${
                    platform.isPremium && !isPro ? 'opacity-75' : ''
                  }`}
                  onClick={() => generateCollage(platform)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className={`p-2 rounded-lg text-white ${platform.color}`}>
                        {platform.icon}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium">{platform.name}</h3>
                        <p className="text-xs text-gray-500">
                          {platform.dimensions.width} × {platform.dimensions.height}
                        </p>
                      </div>
                      {platform.isPremium && (
                        <Badge 
                          variant={!isPro ? "secondary" : "default"}
                          className={!isPro ? "bg-gray-500" : "bg-amber-500 hover:bg-amber-600"}
                        >
                          <Crown className="w-3 h-3 mr-1" />
                          Pro
                        </Badge>
                      )}
                    </div>

                    {platform.isPremium && !isPro && (
                      <Button 
                        size="sm" 
                        className="w-full bg-amber-500 hover:bg-amber-600"
                        onClick={(e) => {
                          e.stopPropagation()
                          window.location.href = '/upgrade'
                        }}
                      >
                        <Crown className="w-3 h-3 mr-1" />
                        Actualizar a Pro
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {!isPro && (
              <div className="text-center p-4 bg-amber-50 rounded-lg border border-amber-200">
                <p className="text-sm text-amber-800 mb-2">
                  Desbloquea todas las plantillas premium con FaceFlip Pro
                </p>
                <Button 
                  size="sm"
                  className="bg-amber-500 hover:bg-amber-600"
                  onClick={() => window.location.href = '/upgrade'}
                >
                  <Crown className="w-3 h-3 mr-1" />
                  Ver Planes Pro
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Back button */}
            <Button 
              variant="outline" 
              size="sm"
              onClick={resetModal}
              className="mb-4"
            >
              ← Volver a selección
            </Button>

            {/* Platform info */}
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
              <div className={`p-2 rounded-lg text-white ${selectedPlatform.color}`}>
                {selectedPlatform.icon}
              </div>
              <div>
                <h3 className="font-medium">{selectedPlatform.name}</h3>
                <p className="text-sm text-gray-600">
                  Optimizado para {selectedPlatform.dimensions.width} × {selectedPlatform.dimensions.height}
                </p>
              </div>
            </div>

            {/* Loading state */}
            {isGenerating && (
              <div className="text-center py-8">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
                <p className="text-gray-600">Generando tu collage...</p>
              </div>
            )}

            {/* Generated collage */}
            {generatedCollageUrl && (
              <div className="space-y-4">
                <div className="text-center">
                  <img 
                    src={generatedCollageUrl} 
                    alt="Collage generado"
                    className="max-w-full max-h-96 mx-auto rounded-lg shadow-lg"
                  />
                </div>

                <div className="flex gap-3 justify-center">
                  <Button onClick={downloadCollage} className="flex-1 max-w-xs">
                    <Download className="w-4 h-4 mr-2" />
                    Descargar
                  </Button>
                  
                  <Button 
                    variant="outline" 
                    onClick={() => shareToSocial(selectedPlatform)}
                    className="flex-1 max-w-xs"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    Compartir
                  </Button>
                </div>

                <div className="text-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(`¡Mira mis looks favoritos de FaceFlip! 💫 ${window.location.origin}`)}
                    className="text-gray-600"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 mr-2" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-2" />
                        Copiar enlace
                      </>
                    )}
                  </Button>
                </div>

                {/* Sharing tips */}
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h4 className="font-medium text-blue-900 mb-2">
                    💡 Consejos para {selectedPlatform.name}
                  </h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    {getSharingTips(selectedPlatform.id).map((tip, index) => (
                      <li key={index}>• {tip}</li>
                    ))}
                  </ul>
                  
                  {/* Recommended hashtags */}
                  <div className="mt-3 pt-3 border-t border-blue-200">
                    <p className="text-xs text-blue-700 mb-1">Hashtags recomendados:</p>
                    <p className="text-xs text-blue-600 font-mono">
                      {getRecommendedHashtags(selectedPlatform.id).join(' ')}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}