// Offline synchronization manager

import { offlineStorage } from './offline-storage'
import { serviceWorkerManager } from './service-worker'

interface SyncStatus {
  isOnline: boolean
  isSyncing: boolean
  pendingSwipes: number
  lastSyncTime: Date | null
  syncErrors: string[]
}

class OfflineSyncManager {
  private syncStatus: SyncStatus = {
    isOnline: navigator.onLine,
    isSyncing: false,
    pendingSwipes: 0,
    lastSyncTime: null,
    syncErrors: []
  }

  private listeners: Map<string, Function[]> = new Map()
  private syncInterval: NodeJS.Timeout | null = null

  constructor() {
    this.initializeListeners()
    this.startPeriodicSync()
  }

  private initializeListeners() {
    // Listen for online/offline events
    window.addEventListener('online', () => {
      this.updateSyncStatus({ isOnline: true })
      this.syncWhenOnline()
    })

    window.addEventListener('offline', () => {
      this.updateSyncStatus({ isOnline: false })
    })

    // Listen for service worker events
    serviceWorkerManager.on('online', () => {
      this.syncWhenOnline()
    })
  }

  private startPeriodicSync() {
    // Sync every 30 seconds when online
    this.syncInterval = setInterval(() => {
      if (this.syncStatus.isOnline && !this.syncStatus.isSyncing) {
        this.syncPendingData()
      }
    }, 30000)
  }

  private updateSyncStatus(updates: Partial<SyncStatus>) {
    this.syncStatus = { ...this.syncStatus, ...updates }
    this.emit('sync-status-changed', this.syncStatus)
  }

  async syncWhenOnline(): Promise<void> {
    if (!this.syncStatus.isOnline || this.syncStatus.isSyncing) {
      return
    }

    await this.syncPendingData()
  }

  async syncPendingData(): Promise<void> {
    if (this.syncStatus.isSyncing) {
      return
    }

    this.updateSyncStatus({ isSyncing: true, syncErrors: [] })

    try {
      // Get pending swipes
      const pendingSwipes = await offlineStorage.getOfflineSwipes()
      this.updateSyncStatus({ pendingSwipes: pendingSwipes.length })

      if (pendingSwipes.length === 0) {
        this.updateSyncStatus({ 
          isSyncing: false, 
          lastSyncTime: new Date() 
        })
        return
      }

      // Sync each swipe
      const syncPromises = pendingSwipes.map(swipe => this.syncSwipe(swipe))
      const results = await Promise.allSettled(syncPromises)

      // Process results
      const errors: string[] = []
      let syncedCount = 0

      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          syncedCount++
        } else {
          errors.push(`Failed to sync swipe ${pendingSwipes[index].id}: ${result.reason}`)
        }
      })

      this.updateSyncStatus({
        isSyncing: false,
        lastSyncTime: new Date(),
        syncErrors: errors,
        pendingSwipes: pendingSwipes.length - syncedCount
      })

      if (syncedCount > 0) {
        this.emit('sync-completed', { syncedCount, errors })
      }

    } catch (error) {
      this.updateSyncStatus({
        isSyncing: false,
        syncErrors: [`Sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      })
    }
  }

  private async syncSwipe(swipe: any): Promise<void> {
    try {
      const response = await fetch('/api/swipe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          direction: swipe.direction,
          look: swipe.look,
          uid: swipe.uid,
          offline: true // Flag to indicate this is an offline sync
        })
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      // Mark as synced and remove from offline storage
      await offlineStorage.markSwipeSynced(swipe.id)
      await offlineStorage.deleteSwipe(swipe.id)

    } catch (error) {
      console.error('Failed to sync swipe:', swipe.id, error)
      throw error
    }
  }

  async saveOfflineSwipe(direction: string, look: any, uid: string): Promise<string> {
    try {
      const swipeId = await offlineStorage.saveOfflineSwipe({
        direction,
        look,
        uid
      })

      // Update pending count
      const pendingSwipes = await offlineStorage.getOfflineSwipes()
      this.updateSyncStatus({ pendingSwipes: pendingSwipes.length })

      // Try to sync immediately if online
      if (this.syncStatus.isOnline) {
        // Don't await this to avoid blocking the UI
        this.syncPendingData().catch(console.error)
      }

      return swipeId
    } catch (error) {
      console.error('Failed to save offline swipe:', error)
      throw error
    }
  }

  async retryFailedSync(): Promise<void> {
    if (this.syncStatus.isOnline) {
      await this.syncPendingData()
    }
  }

  getSyncStatus(): SyncStatus {
    return { ...this.syncStatus }
  }

  async getPendingSwipesCount(): Promise<number> {
    try {
      const pendingSwipes = await offlineStorage.getOfflineSwipes()
      return pendingSwipes.length
    } catch (error) {
      console.error('Failed to get pending swipes count:', error)
      return 0
    }
  }

  // Event emitter functionality
  on(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, [])
    }
    this.listeners.get(event)!.push(callback)
  }

  off(event: string, callback: Function): void {
    const eventListeners = this.listeners.get(event)
    if (eventListeners) {
      const index = eventListeners.indexOf(callback)
      if (index > -1) {
        eventListeners.splice(index, 1)
      }
    }
  }

  private emit(event: string, ...args: any[]): void {
    const eventListeners = this.listeners.get(event)
    if (eventListeners) {
      eventListeners.forEach(callback => callback(...args))
    }
  }

  destroy(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval)
      this.syncInterval = null
    }
    this.listeners.clear()
  }
}

// Singleton instance
export const offlineSyncManager = new OfflineSyncManager()

// Utility functions
export function isOfflineCapable(): boolean {
  return 'serviceWorker' in navigator && 'indexedDB' in window
}

export async function initOfflineSync(): Promise<void> {
  try {
    // Initialize offline storage first
    await offlineStorage.init()
    
    // Start sync manager
    console.log('Offline sync initialized')
  } catch (error) {
    console.error('Failed to initialize offline sync:', error)
  }
}