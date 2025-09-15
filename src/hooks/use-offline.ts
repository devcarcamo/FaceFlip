import { useState, useEffect, useCallback } from 'react'
import { offlineSyncManager } from '@/lib/offline-sync'
import { serviceWorkerManager } from '@/lib/service-worker'
import { useNetworkStatus } from '@/hooks/use-network-status'

interface OfflineState {
  isOfflineCapable: boolean
  isServiceWorkerActive: boolean
  pendingActions: number
  isSyncing: boolean
  lastSyncTime: Date | null
  syncErrors: string[]
}

interface OfflineActions {
  saveOfflineSwipe: (direction: string, look: any, uid: string) => Promise<string>
  retrySync: () => Promise<void>
  clearOfflineData: () => Promise<void>
}

export function useOffline(): OfflineState & OfflineActions {
  const [offlineState, setOfflineState] = useState<OfflineState>({
    isOfflineCapable: false,
    isServiceWorkerActive: false,
    pendingActions: 0,
    isSyncing: false,
    lastSyncTime: null,
    syncErrors: []
  })

  const { isOnline } = useNetworkStatus()

  useEffect(() => {
    // Initialize offline capabilities
    const initOffline = async () => {
      try {
        // Check if offline features are supported
        const isOfflineCapable = 'serviceWorker' in navigator && 'indexedDB' in window

        // Register service worker if supported
        let isServiceWorkerActive = false
        if (isOfflineCapable) {
          const swStatus = await serviceWorkerManager.register()
          isServiceWorkerActive = swStatus.isActive
        }

        setOfflineState(prev => ({
          ...prev,
          isOfflineCapable,
          isServiceWorkerActive
        }))

        // Get initial sync status
        const syncStatus = offlineSyncManager.getSyncStatus()
        setOfflineState(prev => ({
          ...prev,
          pendingActions: syncStatus.pendingSwipes,
          isSyncing: syncStatus.isSyncing,
          lastSyncTime: syncStatus.lastSyncTime,
          syncErrors: syncStatus.syncErrors
        }))

      } catch (error) {
        console.error('Failed to initialize offline capabilities:', error)
      }
    }

    initOffline()
  }, [])

  useEffect(() => {
    // Listen for sync status changes
    const handleSyncStatusChange = (syncStatus: any) => {
      setOfflineState(prev => ({
        ...prev,
        pendingActions: syncStatus.pendingSwipes,
        isSyncing: syncStatus.isSyncing,
        lastSyncTime: syncStatus.lastSyncTime,
        syncErrors: syncStatus.syncErrors
      }))
    }

    offlineSyncManager.on('sync-status-changed', handleSyncStatusChange)

    return () => {
      offlineSyncManager.off('sync-status-changed', handleSyncStatusChange)
    }
  }, [])

  const saveOfflineSwipe = useCallback(async (direction: string, look: any, uid: string): Promise<string> => {
    if (!offlineState.isOfflineCapable) {
      throw new Error('Offline functionality not available')
    }

    try {
      const swipeId = await offlineSyncManager.saveOfflineSwipe(direction, look, uid)
      return swipeId
    } catch (error) {
      console.error('Failed to save offline swipe:', error)
      throw error
    }
  }, [offlineState.isOfflineCapable])

  const retrySync = useCallback(async (): Promise<void> => {
    if (!isOnline) {
      throw new Error('Cannot sync while offline')
    }

    try {
      await offlineSyncManager.retryFailedSync()
    } catch (error) {
      console.error('Failed to retry sync:', error)
      throw error
    }
  }, [isOnline])

  const clearOfflineData = useCallback(async (): Promise<void> => {
    try {
      const { offlineStorage } = await import('@/lib/offline-storage')
      await offlineStorage.clearAllData()
      
      // Clear service worker caches
      await serviceWorkerManager.clearCache()
      
      // Update state
      setOfflineState(prev => ({
        ...prev,
        pendingActions: 0,
        syncErrors: []
      }))
    } catch (error) {
      console.error('Failed to clear offline data:', error)
      throw error
    }
  }, [])

  return {
    ...offlineState,
    saveOfflineSwipe,
    retrySync,
    clearOfflineData
  }
}