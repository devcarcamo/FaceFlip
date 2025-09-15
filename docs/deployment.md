# Deployment Guide

## Vercel Production Deployment

### Required Environment Variables

Configure these variables in your Vercel dashboard:

#### Database
```bash
# Vercel Postgres (automatically configured when you add Vercel Postgres)
DATABASE_PROVIDER="postgresql"
DATABASE_URL="postgres://user:pass@host:5432/db?sslmode=require"
```

#### n8n Integration
```bash
N8N_WEBHOOK_URL="https://your-production-n8n.com/webhook/faceflip-generate"
OPENAI_API_KEY="sk-your-production-openai-key"
```

#### AWS S3
```bash
AWS_ACCESS_KEY_ID="your-production-access-key"
AWS_SECRET_ACCESS_KEY="your-production-secret-key"
AWS_S3_TEMP_BUCKET="faceflip-temp-prod"
AWS_S3_ASSETS_BUCKET="faceflip-assets-prod"
AWS_REGION="eu-north-1"
```

#### Stripe
```bash
STRIPE_SECRET_KEY="sk_live_your_production_key"
STRIPE_PRICE_ID="price_your_production_product_id"
STRIPE_WEBHOOK_SECRET="whsec_your_production_webhook_secret"
```

#### Next.js
```bash
NEXTAUTH_SECRET="your-secure-production-secret"
NEXTAUTH_URL="https://your-domain.com"
NODE_ENV="production"
```

#### Vercel KV (automatically configured)
```bash
# These are automatically set by Vercel when you add Vercel KV
KV_URL="redis://..."
KV_REST_API_URL="https://..."
KV_REST_API_TOKEN="..."
```

### Setup Steps

1. **Create Vercel Project**
   ```bash
   vercel --prod
   ```

2. **Add Vercel Postgres**
   - Go to Vercel Dashboard → Storage → Create Database → Postgres
   - This automatically sets `DATABASE_URL`

3. **Add Vercel KV**
   - Go to Vercel Dashboard → Storage → Create Database → KV
   - This automatically sets KV environment variables

4. **Configure Environment Variables**
   - Add all the variables listed above in Vercel Dashboard → Settings → Environment Variables

5. **Deploy Database Schema**
   ```bash
   # Copy production schema for deployment
   cp prisma/schema.production.prisma prisma/schema.prisma
   
   # Generate client and deploy schema
   npx prisma generate
   npx prisma db push
   
   # Or create and run migrations
   npx prisma migrate deploy
   ```

### Staging Environment

For staging/preview deployments, use test credentials:

```bash
DATABASE_PROVIDER="postgresql"
DATABASE_URL="postgres://staging-db-url"
STRIPE_SECRET_KEY="sk_test_staging_key"
N8N_WEBHOOK_URL="https://staging-n8n.com/webhook/..."
# ... other staging variables
```

### Health Checks

After deployment, verify:

1. **Database Connection**: Check `/api/health` endpoint
2. **KV Storage**: Verify session storage works
3. **n8n Integration**: Test image generation flow
4. **Stripe**: Test payment flow in test mode first

### Monitoring

- **Error Tracking**: Configure Sentry or similar
- **Performance**: Use Vercel Analytics
- **Business Metrics**: Monitor conversion rates and user engagement