'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Crown, Lock, Check } from 'lucide-react'

interface Template {
  id: string
  name: string
  description: string
  isPremium: boolean
  preview: string
  available: boolean
  locked: boolean
}

interface CollageTemplatesProps {
  onSelectTemplate: (templateId: string) => void
  selectedTemplate?: string
  className?: string
}

export default function CollageTemplates({ 
  onSelectTemplate, 
  selectedTemplate = 'basic',
  className 
}: CollageTemplatesProps) {
  const [templates, setTemplates] = useState<Template[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isPro, setIsPro] = useState(false)

  useEffect(() => {
    loadTemplates()
  }, [])

  const loadTemplates = async () => {
    try {
      const response = await fetch('/api/collage/templates')
      if (response.ok) {
        const data = await response.json()
        setTemplates(data.templates)
        setIsPro(data.isPro)
      }
    } catch (error) {
      console.error('Error loading templates:', error)
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className={`space-y-4 ${className}`}>
        <h3 className="font-semibold">Plantillas de Collage</h3>
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="aspect-[9/16] bg-gray-200 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Plantillas de Collage</h3>
        {!isPro && (
          <Badge variant="outline" className="border-amber-500 text-amber-600">
            <Crown className="w-3 h-3 mr-1" />
            Pro disponible
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {templates.map((template) => (
          <Card 
            key={template.id}
            className={`cursor-pointer transition-all hover:shadow-md ${
              selectedTemplate === template.id 
                ? 'ring-2 ring-blue-500 border-blue-500' 
                : ''
            } ${
              template.locked ? 'opacity-75' : ''
            }`}
            onClick={() => {
              if (template.available) {
                onSelectTemplate(template.id)
              }
            }}
          >
            <CardContent className="p-3">
              <div className="aspect-[9/16] bg-gray-100 rounded-lg mb-2 relative overflow-hidden">
                {/* Template preview placeholder */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-2xl mb-1">
                      {template.id === 'basic' && '📱'}
                      {template.id === 'magazine' && '📰'}
                      {template.id === 'instagram' && '📸'}
                      {template.id === 'tiktok' && '🎵'}
                      {template.id === 'pinterest' && '📌'}
                      {template.id === 'facebook' && '👥'}
                    </div>
                    <div className="text-xs text-gray-500">{template.name}</div>
                  </div>
                </div>

                {/* Premium badge */}
                {template.isPremium && (
                  <div className="absolute top-2 right-2">
                    <Badge 
                      variant={template.locked ? "secondary" : "default"}
                      className={template.locked ? "bg-gray-500" : "bg-amber-500 hover:bg-amber-600"}
                    >
                      <Crown className="w-3 h-3 mr-1" />
                      Pro
                    </Badge>
                  </div>
                )}

                {/* Lock overlay */}
                {template.locked && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <Lock className="w-6 h-6 text-white" />
                  </div>
                )}

                {/* Selected indicator */}
                {selectedTemplate === template.id && template.available && (
                  <div className="absolute top-2 left-2">
                    <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <h4 className="font-medium text-sm">{template.name}</h4>
                <p className="text-xs text-gray-600 line-clamp-2">
                  {template.description}
                </p>
              </div>

              {template.locked && (
                <Button 
                  size="sm" 
                  className="w-full mt-2 bg-amber-500 hover:bg-amber-600"
                  onClick={(e) => {
                    e.stopPropagation()
                    window.location.href = '/upgrade'
                  }}
                >
                  <Crown className="w-3 h-3 mr-1" />
                  Desbloquear
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {!isPro && (
        <div className="text-center p-4 bg-amber-50 rounded-lg border border-amber-200">
          <p className="text-sm text-amber-800 mb-2">
            Desbloquea plantillas premium con FaceFlip Pro
          </p>
          <Button 
            size="sm"
            className="bg-amber-500 hover:bg-amber-600"
            onClick={() => window.location.href = '/upgrade'}
          >
            <Crown className="w-3 h-3 mr-1" />
            Actualizar a Pro
          </Button>
        </div>
      )}
    </div>
  )
}