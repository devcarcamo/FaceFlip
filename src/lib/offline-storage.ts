// IndexedDB wrapper for offline data storage

interface OfflineSwipe {
  id: string
  direction: string
  look: any
  uid: string
  timestamp: number
  synced: boolean
}

interface OfflineData {
  swipes: OfflineSwipe[]
  looks: any[]
  userPreferences: any
}

class OfflineStorage {
  private dbName = 'FaceFlipOffline'
  private dbVersion = 1
  private db: IDBDatabase | null = null

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB not supported'))
        return
      }

      const request = indexedDB.open(this.dbName, this.dbVersion)

      request.onerror = () => {
        reject(new Error('Failed to open IndexedDB'))
      }

      request.onsuccess = () => {
        this.db = request.result
        resolve()
      }

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result

        // Create object stores
        if (!db.objectStoreNames.contains('swipes')) {
          const swipeStore = db.createObjectStore('swipes', { keyPath: 'id' })
          swipeStore.createIndex('timestamp', 'timestamp', { unique: false })
          swipeStore.createIndex('synced', 'synced', { unique: false })
        }

        if (!db.objectStoreNames.contains('looks')) {
          db.createObjectStore('looks', { keyPath: 'id' })
        }

        if (!db.objectStoreNames.contains('preferences')) {
          db.createObjectStore('preferences', { keyPath: 'key' })
        }
      }
    })
  }

  private async ensureDB(): Promise<IDBDatabase> {
    if (!this.db) {
      await this.init()
    }
    if (!this.db) {
      throw new Error('Database not initialized')
    }
    return this.db
  }

  // Swipe operations
  async saveOfflineSwipe(swipe: Omit<OfflineSwipe, 'id' | 'timestamp' | 'synced'>): Promise<string> {
    const db = await this.ensureDB()
    const id = `swipe_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    const offlineSwipe: OfflineSwipe = {
      ...swipe,
      id,
      timestamp: Date.now(),
      synced: false
    }

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['swipes'], 'readwrite')
      const store = transaction.objectStore('swipes')
      const request = store.add(offlineSwipe)

      request.onsuccess = () => resolve(id)
      request.onerror = () => reject(new Error('Failed to save offline swipe'))
    })
  }

  async getOfflineSwipes(): Promise<OfflineSwipe[]> {
    const db = await this.ensureDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['swipes'], 'readonly')
      const store = transaction.objectStore('swipes')
      const index = store.index('synced')
      const request = index.getAll(false) // Get unsynced swipes

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(new Error('Failed to get offline swipes'))
    })
  }

  async markSwipeSynced(id: string): Promise<void> {
    const db = await this.ensureDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['swipes'], 'readwrite')
      const store = transaction.objectStore('swipes')
      const getRequest = store.get(id)

      getRequest.onsuccess = () => {
        const swipe = getRequest.result
        if (swipe) {
          swipe.synced = true
          const putRequest = store.put(swipe)
          putRequest.onsuccess = () => resolve()
          putRequest.onerror = () => reject(new Error('Failed to mark swipe as synced'))
        } else {
          reject(new Error('Swipe not found'))
        }
      }

      getRequest.onerror = () => reject(new Error('Failed to get swipe'))
    })
  }

  async deleteSwipe(id: string): Promise<void> {
    const db = await this.ensureDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['swipes'], 'readwrite')
      const store = transaction.objectStore('swipes')
      const request = store.delete(id)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(new Error('Failed to delete swipe'))
    })
  }

  // Look operations
  async cacheLooks(looks: any[]): Promise<void> {
    const db = await this.ensureDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['looks'], 'readwrite')
      const store = transaction.objectStore('looks')

      // Clear existing looks first
      const clearRequest = store.clear()
      clearRequest.onsuccess = () => {
        // Add new looks
        let completed = 0
        const total = looks.length

        if (total === 0) {
          resolve()
          return
        }

        looks.forEach(look => {
          const addRequest = store.add(look)
          addRequest.onsuccess = () => {
            completed++
            if (completed === total) {
              resolve()
            }
          }
          addRequest.onerror = () => reject(new Error('Failed to cache look'))
        })
      }
      clearRequest.onerror = () => reject(new Error('Failed to clear existing looks'))
    })
  }

  async getCachedLooks(): Promise<any[]> {
    const db = await this.ensureDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['looks'], 'readonly')
      const store = transaction.objectStore('looks')
      const request = store.getAll()

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(new Error('Failed to get cached looks'))
    })
  }

  // Preferences operations
  async savePreference(key: string, value: any): Promise<void> {
    const db = await this.ensureDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['preferences'], 'readwrite')
      const store = transaction.objectStore('preferences')
      const request = store.put({ key, value })

      request.onsuccess = () => resolve()
      request.onerror = () => reject(new Error('Failed to save preference'))
    })
  }

  async getPreference(key: string): Promise<any> {
    const db = await this.ensureDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['preferences'], 'readonly')
      const store = transaction.objectStore('preferences')
      const request = store.get(key)

      request.onsuccess = () => {
        const result = request.result
        resolve(result ? result.value : null)
      }
      request.onerror = () => reject(new Error('Failed to get preference'))
    })
  }

  // Utility methods
  async clearAllData(): Promise<void> {
    const db = await this.ensureDB()

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['swipes', 'looks', 'preferences'], 'readwrite')
      
      const swipeStore = transaction.objectStore('swipes')
      const lookStore = transaction.objectStore('looks')
      const prefStore = transaction.objectStore('preferences')

      Promise.all([
        new Promise(res => {
          const req = swipeStore.clear()
          req.onsuccess = () => res(undefined)
        }),
        new Promise(res => {
          const req = lookStore.clear()
          req.onsuccess = () => res(undefined)
        }),
        new Promise(res => {
          const req = prefStore.clear()
          req.onsuccess = () => res(undefined)
        })
      ]).then(() => resolve()).catch(() => reject(new Error('Failed to clear data')))
    })
  }

  async getStorageSize(): Promise<number> {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      try {
        const estimate = await navigator.storage.estimate()
        return estimate.usage || 0
      } catch (error) {
        console.error('Failed to get storage size:', error)
        return 0
      }
    }
    return 0
  }
}

// Singleton instance
export const offlineStorage = new OfflineStorage()

// Utility functions
export function isIndexedDBSupported(): boolean {
  return 'indexedDB' in window
}

export async function initOfflineStorage(): Promise<void> {
  try {
    await offlineStorage.init()
    console.log('Offline storage initialized')
  } catch (error) {
    console.error('Failed to initialize offline storage:', error)
  }
}