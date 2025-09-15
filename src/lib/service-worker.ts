// Service Worker registration and management

export interface ServiceWorkerStatus {
  isSupported: boolean
  isRegistered: boolean
  isActive: boolean
  registration?: ServiceWorkerRegistration
}

export class ServiceWorkerManager {
  private registration: ServiceWorkerRegistration | null = null
  private listeners: Map<string, Function[]> = new Map()

  constructor() {
    this.initializeListeners()
  }

  private initializeListeners() {
    // Listen for online/offline events
    window.addEventListener('online', () => {
      this.emit('online')
      this.syncWhenOnline()
    })

    window.addEventListener('offline', () => {
      this.emit('offline')
    })
  }

  async register(): Promise<ServiceWorkerStatus> {
    if (!('serviceWorker' in navigator)) {
      return {
        isSupported: false,
        isRegistered: false,
        isActive: false
      }
    }

    try {
      this.registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      })

      console.log('Service Worker registered successfully:', this.registration)

      // Listen for updates
      this.registration.addEventListener('updatefound', () => {
        const newWorker = this.registration!.installing
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New version available
              this.emit('update-available')
            }
          })
        }
      })

      return {
        isSupported: true,
        isRegistered: true,
        isActive: this.registration.active !== null,
        registration: this.registration
      }
    } catch (error) {
      console.error('Service Worker registration failed:', error)
      return {
        isSupported: true,
        isRegistered: false,
        isActive: false
      }
    }
  }

  async unregister(): Promise<boolean> {
    if (this.registration) {
      try {
        const result = await this.registration.unregister()
        this.registration = null
        return result
      } catch (error) {
        console.error('Service Worker unregistration failed:', error)
        return false
      }
    }
    return false
  }

  async update(): Promise<void> {
    if (this.registration) {
      try {
        await this.registration.update()
      } catch (error) {
        console.error('Service Worker update failed:', error)
      }
    }
  }

  async syncWhenOnline(): Promise<void> {
    if ('serviceWorker' in navigator && 'sync' in window.ServiceWorkerRegistration.prototype) {
      try {
        const registration = await navigator.serviceWorker.ready
        await registration.sync.register('sync-swipes')
        console.log('Background sync registered')
      } catch (error) {
        console.error('Background sync registration failed:', error)
      }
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

  // Cache management
  async clearCache(): Promise<void> {
    if ('caches' in window) {
      try {
        const cacheNames = await caches.keys()
        await Promise.all(
          cacheNames.map(cacheName => caches.delete(cacheName))
        )
        console.log('All caches cleared')
      } catch (error) {
        console.error('Failed to clear caches:', error)
      }
    }
  }

  async getCacheSize(): Promise<number> {
    if ('caches' in window && 'storage' in navigator && 'estimate' in navigator.storage) {
      try {
        const estimate = await navigator.storage.estimate()
        return estimate.usage || 0
      } catch (error) {
        console.error('Failed to get cache size:', error)
        return 0
      }
    }
    return 0
  }
}

// Singleton instance
export const serviceWorkerManager = new ServiceWorkerManager()

// Utility functions
export function isOnline(): boolean {
  return navigator.onLine
}

export function isServiceWorkerSupported(): boolean {
  return 'serviceWorker' in navigator
}

export function isCacheSupported(): boolean {
  return 'caches' in window
}

export function isBackgroundSyncSupported(): boolean {
  return 'serviceWorker' in navigator && 'sync' in window.ServiceWorkerRegistration.prototype
}