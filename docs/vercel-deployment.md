# Vercel Deployment Guide

## Overview

This guide covers the complete deployment process for FaceFlip on Vercel, including environment setup, database migration, and monitoring configuration.

## Prerequisites

- Vercel account with Pro plan (required for KV storage)
- PostgreSQL database (Vercel Postgres, Supabase, or similar)
- n8n instance deployed externally (Railway, DigitalOcean, etc.)
- AWS S3 bucket configured
- Stripe account with products configured

## 1. Initial Vercel Setup

### Connect Repository

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Click "New Project"
3. Import your GitHub repository
4. Select "Next.js" framework (auto-detected)
5. Configure build settings:
   - Build Command: `npm run build`
   - Output Directory: `.next`
   - Install Command: `npm install`

### Configure Domains

1. In project settings, go to "Domains"
2. Add your custom domain (e.g., `faceflip.com`)
3. Configure DNS records as instructed by Vercel

## 2. Environment Variables Configuration

### Production Environment

Copy variables from `.env.vercel.production` to Vercel dashboard:

1. Go to Project Settings > Environment Variables
2. Set environment to "Production"
3. Add each variable from the template file

**Critical Variables:**
```bash
DATABASE_URL=postgres://...
KV_REST_API_URL=https://...
STRIPE_SECRET_KEY=sk_live_...
N8N_WEBHOOK_URL=https://...
NEXTAUTH_SECRET=... (generate with: openssl rand -base64 32)
```

### Preview/Staging Environment

1. Set environment to "Preview"
2. Add variables from `.env.vercel.preview`
3. Ensure test Stripe keys are used

### Development Environment

1. Set environment to "Development"
2. Use local development values
3. Point to local database and services

## 3. Database Setup

### Vercel Postgres (Recommended)

1. Go to Storage tab in Vercel dashboard
2. Create new Postgres database
3. Copy connection string to `DATABASE_URL`
4. Run migrations:

```bash
# Deploy schema to production database
npx prisma db push --schema=./prisma/schema.prisma

# Generate Prisma client
npx prisma generate
```

### Alternative: Supabase

1. Create project at [Supabase](https://supabase.com)
2. Get connection string from Settings > Database
3. Add to Vercel environment variables
4. Run migrations as above

## 4. Vercel KV Setup

### Create KV Database

1. Go to Storage tab in Vercel dashboard
2. Create new KV database
3. Copy connection details to environment variables:
   - `KV_REST_API_URL`
   - `KV_REST_API_TOKEN`
   - `KV_REST_API_READ_ONLY_TOKEN`

### Test KV Connection

```bash
# Test KV connection in Vercel Functions
curl -X POST https://your-app.vercel.app/api/test/kv
```

## 5. External Services Configuration

### n8n Webhook Setup

1. Deploy n8n instance (recommended: Railway, DigitalOcean)
2. Create workflow for FaceFlip look generation
3. Configure webhook URL in Vercel environment
4. Test webhook connectivity:

```bash
curl -X POST https://your-app.vercel.app/api/health/n8n
```

### AWS S3 Configuration

1. Create S3 bucket with public read access
2. Configure CORS policy:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST", "DELETE"],
    "AllowedOrigins": ["https://your-domain.com"],
    "ExposeHeaders": []
  }
]
```

3. Add IAM user with S3 permissions
4. Add credentials to Vercel environment variables

### Stripe Configuration

1. Configure products and prices in Stripe dashboard
2. Set up webhooks pointing to: `https://your-domain.com/api/stripe/webhook`
3. Copy webhook secret to `STRIPE_WEBHOOK_SECRET`
4. Test webhook delivery

## 6. Deployment Configuration

### Build Optimization

The `vercel.json` file includes:
- Function timeout configurations
- Security headers
- CORS settings
- Service Worker configuration

### Function Timeouts

- Standard API routes: 30 seconds
- n8n integration: 60 seconds
- Collage generation: 45 seconds

### Regions

Configured for optimal performance:
- Primary: `iad1` (US East)
- Secondary: `fra1` (Europe)

## 7. Preview Deployments

### Automatic Previews

Vercel automatically creates preview deployments for:
- Pull requests
- Non-production branches
- Manual deployments

### Staging Branch Setup

1. Create `staging` branch
2. Configure branch-specific environment variables
3. Use staging database and services
4. Test all functionality before merging to main

### Preview URLs

- Production: `https://faceflip.vercel.app`
- Staging: `https://faceflip-git-staging.vercel.app`
- PR Previews: `https://faceflip-git-[branch]-[team].vercel.app`

## 8. Monitoring and Alertas

### Vercel Analytics

1. Enable Vercel Analytics in project settings
2. Add `VERCEL_ANALYTICS_ID` to environment variables
3. Monitor Core Web Vitals and user metrics

### Error Monitoring with Sentry

1. Create Sentry project
2. Add `SENTRY_DSN` to environment variables
3. Configure error tracking:

```typescript
// sentry.client.config.ts
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 0.1,
  environment: process.env.NODE_ENV,
});
```

### Custom Monitoring Endpoints

Health check endpoints for monitoring:
- `/api/health` - General health
- `/api/health/n8n` - n8n connectivity
- `/api/health/database` - Database connectivity
- `/api/health/s3` - S3 connectivity

### Alerting Setup

Configure alerts for:
- Function errors (>5% error rate)
- High response times (>5s)
- n8n webhook failures
- Database connection issues
- GDPR cleanup failures

## 9. Performance Optimization

### Edge Functions

Critical endpoints optimized for edge deployment:
- Authentication checks
- Rate limiting
- Health checks

### Caching Strategy

```typescript
// Cache configuration
export const revalidate = 3600; // 1 hour
export const dynamic = 'force-dynamic'; // For user-specific data
```

### Image Optimization

Vercel automatically optimizes images:
- WebP conversion
- Responsive sizing
- CDN delivery

## 10. Security Configuration

### Headers

Security headers configured in `vercel.json`:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`

### CORS

Configured for API routes with appropriate origins.

### Environment Security

- Never commit `.env` files
- Use Vercel's encrypted environment variables
- Rotate secrets regularly

## 11. Deployment Checklist

### Pre-Deployment

- [ ] All environment variables configured
- [ ] Database migrations applied
- [ ] External services (n8n, S3) tested
- [ ] Stripe webhooks configured
- [ ] Domain DNS configured

### Post-Deployment

- [ ] Health checks passing
- [ ] Authentication flow working
- [ ] Payment flow tested
- [ ] n8n integration working
- [ ] GDPR cleanup scheduled
- [ ] Monitoring alerts configured

### Testing Checklist

- [ ] User registration and login
- [ ] Swipe functionality
- [ ] Pro subscription upgrade
- [ ] Affiliate link tracking
- [ ] Collage generation and sharing
- [ ] Mobile responsiveness
- [ ] Offline functionality

## 12. Troubleshooting

### Common Issues

**Database Connection Errors:**
- Check `DATABASE_URL` format
- Verify database is accessible from Vercel
- Check connection pooling limits

**n8n Webhook Timeouts:**
- Increase function timeout in `vercel.json`
- Check n8n instance health
- Verify webhook URL accessibility

**KV Storage Issues:**
- Verify KV credentials
- Check KV instance region
- Test with simple key-value operations

**Build Failures:**
- Check Node.js version compatibility
- Verify all dependencies installed
- Review build logs for specific errors

### Debug Commands

```bash
# Check deployment logs
vercel logs [deployment-url]

# Test function locally
vercel dev

# Check environment variables
vercel env ls

# Force redeploy
vercel --prod --force
```

## 13. Maintenance

### Regular Tasks

- Monitor error rates and performance
- Update dependencies monthly
- Review and rotate secrets quarterly
- Check GDPR compliance logs
- Monitor affiliate conversion rates

### Scaling Considerations

- Monitor function execution limits
- Consider upgrading Vercel plan for higher limits
- Optimize database queries for performance
- Implement additional caching layers if needed

### Backup Strategy

- Database: Automated backups via provider
- Environment variables: Documented in secure location
- Code: Git repository with tags for releases
- User data: GDPR-compliant retention and deletion