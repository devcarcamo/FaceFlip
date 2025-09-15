# FaceFlip Deployment Guide

## Quick Start

This project is configured for deployment on Vercel with the following setup:

### 1. Prerequisites
- Vercel account with Pro plan (for KV storage)
- PostgreSQL database (Vercel Postgres recommended)
- n8n instance deployed externally
- AWS S3 bucket
- Stripe account configured

### 2. Environment Setup
Copy environment variables from the appropriate template:
- Production: `.env.vercel.production`
- Preview/Staging: `.env.vercel.preview`

### 3. Deploy
```bash
# Deploy to preview environment
npm run deploy:preview

# Deploy to production
npm run deploy:production
```

## Configuration Files

### Core Configuration
- `vercel.json` - Vercel deployment configuration
- `.vercelignore` - Files to exclude from deployment
- `package.json` - Deployment scripts added

### Environment Templates
- `.env.vercel.production` - Production environment variables
- `.env.vercel.preview` - Staging environment variables

### Documentation
- `docs/vercel-deployment.md` - Comprehensive deployment guide
- `docs/deployment-checklist.md` - Step-by-step checklist
- `monitoring/vercel-alerts.json` - Monitoring configuration

### Scripts
- `scripts/deploy-vercel.js` - Automated deployment script
- `src/app/api/health/route.ts` - Health check endpoint

## Key Features

### Deployment Configuration
- Optimized function timeouts for different API routes
- Security headers configured
- CORS settings for API endpoints
- Service Worker support
- Multi-region deployment (US East, Europe)

### Monitoring & Health Checks
- `/api/health` endpoint for system health monitoring
- Database, KV, n8n, and S3 connectivity checks
- Admin dashboard with deployment status
- Automated alerting configuration

### Environment Management
- Separate configurations for production and preview
- Secure environment variable templates
- Database migration support
- Feature flag configuration

### Performance Optimization
- Function timeout optimization
- Caching strategies
- Image optimization
- CDN configuration

## Deployment Process

### Automated Deployment
The deployment script (`scripts/deploy-vercel.js`) handles:
1. Environment variable validation
2. Pre-deployment checks (build, tests, TypeScript)
3. Deployment to Vercel
4. Post-deployment verification
5. Health check validation

### Manual Deployment
1. Set up environment variables in Vercel dashboard
2. Connect GitHub repository to Vercel
3. Configure build settings
4. Deploy using Vercel CLI or dashboard

## Monitoring

### Health Monitoring
- Real-time system health dashboard in admin panel
- Automated health checks every 30 seconds
- Service-specific status monitoring
- Response time tracking

### Alerting
Configured alerts for:
- High error rates (>5%)
- Slow response times (>5s)
- n8n webhook failures
- Database connection issues
- GDPR cleanup failures
- Stripe webhook failures

### Business Metrics
- User engagement tracking
- Conversion rate monitoring
- Revenue tracking
- Performance analytics

## Security

### Headers
- Content Security Policy
- XSS Protection
- Frame Options
- Content Type Options

### Environment Security
- Encrypted environment variables
- Secret rotation procedures
- Access control configuration

### GDPR Compliance
- Automated data cleanup
- Privacy controls
- Audit logging
- Data export functionality

## Troubleshooting

### Common Issues
1. **Database Connection**: Check DATABASE_URL format and accessibility
2. **n8n Integration**: Verify webhook URL and instance health
3. **KV Storage**: Confirm KV credentials and region settings
4. **Build Failures**: Review Node.js version and dependencies

### Debug Tools
- Health check endpoint: `/api/health`
- Vercel deployment logs
- Function execution logs
- Error tracking integration

## Support

### Documentation
- Complete deployment guide in `docs/vercel-deployment.md`
- Step-by-step checklist in `docs/deployment-checklist.md`
- Monitoring setup in `monitoring/vercel-alerts.json`

### Monitoring Dashboard
Access the deployment status in the admin dashboard at `/admin/dashboard` to monitor:
- System health status
- Service connectivity
- Response times
- Error rates

For detailed deployment instructions, see `docs/vercel-deployment.md`.