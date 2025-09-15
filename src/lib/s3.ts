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