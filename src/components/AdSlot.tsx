'use client'

import { useEffect, useState } from 'react'

interface AdSlotProps {
  className?: string
  adClient?: string
  adSlot?: string
}

export default function AdSlot({ 
  className = "", 
  adClient = "ca-pub-0000000000000000", // Replace with actual AdSense client ID
  adSlot = "0000000000" // Replace with actual ad slot ID
}: AdSlotProps) {
  const [adLoaded, setAdLoaded] = useState(false)

  useEffect(() => {
    // Only load ads in production environment
    if (process.env.NODE_ENV === 'production') {
      try {
        // Push to AdSense queue
        ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({})
        setAdLoaded(true)
      } catch (error) {
        console.error('Error loading AdSense:', error)
      }
    }
  }, [])

  if (process.env.NODE_ENV !== 'production') {
    return (
      <div className={`bg-gray-200 border-2 border-dashed border-gray-400 rounded-lg p-4 text-center ${className}`}>
        <p className="text-sm text-gray-600">Espacio publicitario</p>
        <p className="text-xs text-gray-500 mt-1">(Solo visible en producción)</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <ins
        className="adsbygoogle block"
        style={{ display: 'block' }}
        data-ad-client={adClient}
        data-ad-slot={adSlot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
      {!adLoaded && (
        <div className="bg-gray-200 rounded-lg p-4 text-center">
          <p className="text-sm text-gray-600">Cargando anuncio...</p>
        </div>
      )}
    </div>
  )
}