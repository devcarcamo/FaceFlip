'use client'

import { useNetworkStatus } from '@/hooks/use-network-status'
import { Wifi, WifiOff, Signal } from 'lucide-react'
import { cn } from '@/lib/utils'

interface NetworkStatusIndicatorProps {
  className?: string
  showDetails?: boolean
}

export function NetworkStatusIndicator({ 
  className, 
  showDetails = false 
}: NetworkStatusIndicatorProps) {
  const { isOnline, isSlowConnection, connectionType } = useNetworkStatus()

  if (isOnline && !isSlowConnection && !showDetails) {
    return null // Don't show anything when connection is good
  }

  const getIcon = () => {
    if (!isOnline) {
      return <WifiOff className="w-4 h-4 text-red-500" />
    }
    
    if (isSlowConnection) {
      return <Signal className="w-4 h-4 text-yellow-500" />
    }
    
    return <Wifi className="w-4 h-4 text-green-500" />
  }

  const getMessage = () => {
    if (!isOnline) {
      return 'Sin conexión'
    }
    
    if (isSlowConnection) {
      return 'Conexión lenta'
    }
    
    return 'Conectado'
  }

  const getStatusColor = () => {
    if (!isOnline) return 'bg-red-100 border-red-200 text-red-800'
    if (isSlowConnection) return 'bg-yellow-100 border-yellow-200 text-yellow-800'
    return 'bg-green-100 border-green-200 text-green-800'
  }

  return (
    <div className={cn(
      'flex items-center gap-2 px-3 py-2 rounded-lg border text-sm',
      getStatusColor(),
      className
    )}>
      {getIcon()}
      <span>{getMessage()}</span>
      {showDetails && connectionType !== 'unknown' && (
        <span className="text-xs opacity-75">({connectionType})</span>
      )}
    </div>
  )
}