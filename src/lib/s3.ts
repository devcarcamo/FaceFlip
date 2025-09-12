import { S3Client } from '@aws-sdk/client-s3'

// Initialize S3 client with automatic redirect handling
export const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'eu-north-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
  },
  // Habilitar seguimiento de redirecciones
  followRegionRedirects: true
})

// Mock KV storage for development
// In production, this would be replaced with actual Vercel KV
export const mockKV = {
  data: new Map<string, any>(),
  
  async hset(key: string, value: any) {
    this.data.set(key, value)
  },
  
  async hget(key: string) {
    return this.data.get(key)
  },
  
  async lpush(key: string, value: string) {
    if (!this.data.has(key)) {
      this.data.set(key, [])
    }
    const list = this.data.get(key)
    list.unshift(value)
  },
  
  async lrange(key: string, start: number, end: number) {
    const list = this.data.get(key) || []
    return list.slice(start, end + 1)
  },
  
  async sadd(key: string, value: string) {
    if (!this.data.has(key)) {
      this.data.set(key, new Set())
    }
    const set = this.data.get(key)
    set.add(value)
  },
  
  async spop(key: string, count: number): Promise<string[]> {
    const set = this.data.get(key) || new Set()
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
}