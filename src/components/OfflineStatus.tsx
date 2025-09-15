'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Wifi, WifiOff, RefreshCw, AlertCircle, CheckCircle, Clock } from 'lucide-react'
import { offlineSyncManager } from '@/lib/offline-sync'
import { useNetworkStatus } from '@/hooks/use-network-status'
import { cn } from '@/lib/utils'

interface SyncStatus {
  isOnline: boolean
  isSyncing: boolean
  pendingSwipes: number
  lastSyncTime: Date | null
  syncErrors: string[]
}

interface OfflineStatusProps {
  className?: string
  showDetails?: boolean
  compact?: boolean
}

export function OfflineStatus({ 
  className, 
  showDetails = false, 
  compact = false 
}: OfflineStatusProps) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(offlineSyncManager.getSyncStatus())
  const { isOnline } = useNetworkStatus()

  useEffect(() => {
    const handleSyncStatusChange = (status: SyncStatus) => {
      setSyncStatus(status)
    }

    offlineSyncManager.on('sync-status-changed', handleSyncStatusChange)

    return () => {
      offlineSyncManager.off('sync-status-changed', handleSyncStatusChange)
    }
  }, [])

  const handleRetrySync = async () => {
    try {
      await offlineSyncManager.retryFailedSync()
    } catch (error) {
      console.error('Failed to retry sync:', error)
    }
  }

  const getStatusIcon = () => {
    if (!isOnline) {
      return <WifiOff className="w-4 h-4 text-red-500" />
    }
    
    if (syncStatus.isSyncing) {
      return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />
    }
    
    if (syncStatus.syncErrors.length > 0) {
      return <AlertCircle className="w-4 h-4 text-yellow-500" />
    }
    
    if (syncStatus.pendingSwipes > 0) {
      return <Clock className="w-4 h-4 text-orange-500" />
    }
    
    return <CheckCircle className="w-4 h-4 text-green-500" />
  }

  const getStatusMessage = () => {
    if (!isOnline) {
      return 'Sin conexión'
    }
    
    if (syncStatus.isSyncing) {
      return 'Sincronizando...'
    }
    
    if (syncStatus.syncErrors.length > 0) {
      return 'Error de sincronización'
    }
    
    if (syncStatus.pendingSwipes > 0) {
      return `${syncStatus.pendingSwipes} acción${syncStatus.pendingSwipes > 1 ? 'es' : ''} pendiente${syncStatus.pendingSwipes > 1 ? 's' : ''}`
    }
    
    return 'Sincronizado'
  }

  const getStatusColor = () => {
    if (!isOnline) return 'border-red-200 bg-red-50 text-red-800'
    if (syncStatus.isSyncing) return 'border-blue-200 bg-blue-50 text-blue-800'
    if (syncStatus.syncErrors.length > 0) return 'border-yellow-200 bg-yellow-50 text-yellow-800'
    if (syncStatus.pendingSwipes > 0) return 'border-orange-200 bg-orange-50 text-orange-800'
    return 'border-green-200 bg-green-50 text-green-800'
  }

  // Don't show if everything is fine and not showing details
  if (!showDetails && isOnline && syncStatus.pendingSwipes === 0 && syncStatus.syncErrors.length === 0) {
    return null
  }

  if (compact) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        {getStatusIcon()}
        <span className="text-sm">{getStatusMessage()}</span>
        {syncStatus.syncErrors.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            onClick={handleRetrySync}
            className="h-6 px-2 text-xs"
          >
            Reintentar
          </Button>
        )}
      </div>
    )
  }

  return (
    <Card className={cn('border', getStatusColor(), className)}>
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            <span className="text-sm font-medium">{getStatusMessage()}</span>
          </div>
          
          {syncStatus.syncErrors.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleRetrySync}
              className="h-7 px-3 text-xs"
            >
              <RefreshCw className="w-3 h-3 mr-1" />
              Reintentar
            </Button>
          )}
        </div>

        {showDetails && (
          <div className="mt-2 space-y-1">
            {syncStatus.lastSyncTime && (
              <p className="text-xs opacity-75">
                Última sincronización: {syncStatus.lastSyncTime.toLocaleTimeString()}
              </p>
            )}
            
            {syncStatus.syncErrors.length > 0 && (
              <div className="text-xs">
                <p className="font-medium mb-1">Errores:</p>
                <ul className="list-disc list-inside space-y-1 opacity-75">
                  {syncStatus.syncErrors.slice(0, 3).map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                  {syncStatus.syncErrors.length > 3 && (
                    <li>... y {syncStatus.syncErrors.length - 3} más</li>
                  )}
                </ul>
              </div>
            )}
            
            {!isOnline && (
              <p className="text-xs opacity-75">
                Las acciones se sincronizarán cuando se restaure la conexión
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default OfflineStatus