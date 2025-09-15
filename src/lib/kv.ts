// KV Storage abstraction layer
// Uses Vercel KV in production, fallback to in-memory storage in development

let kvClient: any = null
let fallbackStorage: Map<string, any> | null = null

// Initialize KV client
async function getKVClient() {
  if (kvClient) return kvClient

  // Try to use Vercel KV in production or when KV_URL is available
  if (process.env.KV_URL || process.env.VERCEL_ENV) {
    try {
      const { kv } = await import('@vercel/kv')
      kvClient = kv
      console.log('✅ Using Vercel KV for storage')
      return kvClient
    } catch (error) {
      console.warn('⚠️ Vercel KV not available, falling back to in-memory storage:', error)
    }
  }

  // Fallback to in-memory storage for development
  if (!fallbackStorage) {
    fallbackStorage = new Map<string, any>()
    console.log('📝 Using in-memory storage (development mode)')
  }
  
  return null // Indicates fallback mode
}

// KV Storage interface
export const kvStore = {
  async hset(key: string, value: any) {
    const client = await getKVClient()
    if (client) {
      return await client.hset(key, value)
    } else {
      // Fallback mode
      fallbackStorage!.set(key, value)
    }
  },
  
  async hget(key: string) {
    const client = await getKVClient()
    if (client) {
      return await client.hget(key)
    } else {
      // Fallback mode
      return fallbackStorage!.get(key)
    }
  },
  
  async lpush(key: string, value: string) {
    const client = await getKVClient()
    if (client) {
      return await client.lpush(key, value)
    } else {
      // Fallback mode
      if (!fallbackStorage!.has(key)) {
        fallbackStorage!.set(key, [])
      }
      const list = fallbackStorage!.get(key)
      list.unshift(value)
      return list.length
    }
  },
  
  async lrange(key: string, start: number, end: number) {
    const client = await getKVClient()
    if (client) {
      return await client.lrange(key, start, end)
    } else {
      // Fallback mode
      const list = fallbackStorage!.get(key) || []
      // Handle negative indices like Redis does
      if (end === -1) end = list.length - 1
      return list.slice(start, end + 1)
    }
  },
  
  async sadd(key: string, value: string) {
    const client = await getKVClient()
    if (client) {
      return await client.sadd(key, value)
    } else {
      // Fallback mode
      if (!fallbackStorage!.has(key)) {
        fallbackStorage!.set(key, new Set())
      }
      const set = fallbackStorage!.get(key)
      const sizeBefore = set.size
      set.add(value)
      return set.size - sizeBefore // Return number of elements added
    }
  },
  
  async spop(key: string, count: number = 1): Promise<string[]> {
    const client = await getKVClient()
    if (client) {
      const result = await client.spop(key, count)
      // Vercel KV might return a single value or array
      return Array.isArray(result) ? result : result ? [result] : []
    } else {
      // Fallback mode
      const set = fallbackStorage!.get(key) || new Set()
      const result: string[] = []
      for (let i = 0; i < count && set.size > 0; i++) {
        const value = Array.from(set)[0]
        if (value) {
          set.delete(value)
          result.push(value as string)
        }
      }
      return result
    }
  },

  async del(key: string) {
    const client = await getKVClient()
    if (client) {
      return await client.del(key)
    } else {
      // Fallback mode
      const existed = fallbackStorage!.has(key)
      fallbackStorage!.delete(key)
      return existed ? 1 : 0
    }
  },

  async exists(key: string) {
    const client = await getKVClient()
    if (client) {
      return await client.exists(key)
    } else {
      // Fallback mode
      return fallbackStorage!.has(key) ? 1 : 0
    }
  },

  async get(key: string) {
    const client = await getKVClient()
    if (client) {
      return await client.get(key)
    } else {
      // Fallback mode
      return fallbackStorage!.get(key)
    }
  },

  async set(key: string, value: any) {
    const client = await getKVClient()
    if (client) {
      return await client.set(key, value)
    } else {
      // Fallback mode
      fallbackStorage!.set(key, value)
      return 'OK'
    }
  },

  async setex(key: string, seconds: number, value: any) {
    const client = await getKVClient()
    if (client) {
      return await client.setex(key, seconds, value)
    } else {
      // Fallback mode - just set the value (no expiration in memory)
      fallbackStorage!.set(key, value)
      // In a real implementation, you'd want to set a timeout to delete the key
      setTimeout(() => {
        fallbackStorage!.delete(key)
      }, seconds * 1000)
      return 'OK'
    }
  }
}

// For backward compatibility, export as mockKV
export const mockKV = kvStore