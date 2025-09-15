'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ShoppingBag, ExternalLink } from 'lucide-react'

interface PurchaseButtonProps {
  lookId: string
  affiliateUrl: string
  commission: number
  sessionId: string
  userId?: string
  className?: string
  size?: 'sm' | 'default' | 'lg'
  variant?: 'default' | 'outline' | 'ghost'
}

export default function PurchaseButton({
  lookId,
  affiliateUrl,
  commission,
  sessionId,
  userId,
  className = '',
  size = 'default',
  variant = 'default'
}: PurchaseButtonProps) {
  const [isTracking, setIsTracking] = useState(false)

  const handlePurchaseClick = async () => {
    if (isTracking) return
    
    setIsTracking(true)
    
    try {
      // Track the affiliate click
      const response = await fetch('/api/affiliate/click', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lookId,
          sessionId,
          userId,
          affiliateUrl
        })
      })

      if (!response.ok) {
        console.error('Failed to track affiliate click')
      }

      // Open affiliate URL in new tab
      window.open(affiliateUrl, '_blank', 'noopener,noreferrer')
    } catch (error) {
      console.error('Error tracking affiliate click:', error)
      // Still open the link even if tracking fails
      window.open(affiliateUrl, '_blank', 'noopener,noreferrer')
    } finally {
      setIsTracking(false)
    }
  }

  return (
    <Button
      onClick={handlePurchaseClick}
      disabled={isTracking}
      size={size}
      variant={variant}
      className={`${className} ${isTracking ? 'opacity-75' : ''}`}
    >
      {isTracking ? (
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
      ) : (
        <ShoppingBag className="w-4 h-4 mr-2" />
      )}
      Comprar
      <ExternalLink className="w-3 h-3 ml-1" />
    </Button>
  )
}