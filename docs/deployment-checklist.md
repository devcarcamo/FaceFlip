# Deployment Checklist

## Pre-Deployment Checklist

### 1. Environment Setup
- [ ] PostgreSQL database created and accessible
- [ ] Vercel KV instance created
- [ ] AWS S3 bucket configured with proper CORS
- [ ] n8n instance deployed and webhook URL obtained
- [ ] Stripe products and webhooks configured
- [ ] Domain DNS configured (if using custom domain)

### 2. Environment Variables
- [ ] All production environment variables set in Vercel dashboard
- [ ] All preview environment variables set for staging
- [ ] Secrets properly configured (NEXTAUTH_SECRET, API keys)
- [ ] Database URLs point to correct instances
- [ ] Webhook URLs are publicly accessible

### 3. Code Preparation
- [ ] All tests passing (`npm run test`)
- [ ] Build succeeds locally (`npm run build`)
- [ ] TypeScript compilation clean (`npx tsc --noEmit`)
- [ ] Prisma schema validated (`npx prisma validate`)
- [ ] No sensitive data in code or environment files

### 4. Database Migration
- [ ] Production database schema deployed (`npx prisma db push`)
- [ ] Prisma client generated for production schema
- [ ] Database connection tested from Vercel environment

## Deployment Steps

### 1. Initial Deployment
```bash
# Deploy to preview first
npm run deploy:preview

# Test preview deployment thoroughly
# Then deploy to production
npm run deploy:production
```

### 2. Verify Deployment
- [ ] Health check endpoint responds (`/api/health`)
- [ ] Main page loads correctly
- [ ] Authentication flow works
- [ ] Payment flow functional (test mode first)
- [ ] n8n integration working
- [ ] Image upload to S3 working
- [ ] GDPR cleanup scheduled

### 3. Post-Deployment Configuration
- [ ] Stripe webhooks pointing to production URL
- [ ] n8n webhooks configured for production
- [ ] Monitoring alerts configured
- [ ] Error tracking (Sentry) configured
- [ ] Analytics tracking enabled

## Production Verification

### Functional Tests
- [ ] User registration and login
- [ ] Anonymous session functionality
- [ ] Swipe functionality with look generation
- [ ] Pro subscription upgrade flow
- [ ] Payment processing (small test transaction)
- [ ] Affiliate link tracking
- [ ] Collage generation and download
- [ ] Social sharing functionality
- [ ] Mobile responsiveness
- [ ] Offline functionality basics

### Performance Tests
- [ ] Page load times < 3 seconds
- [ ] API response times < 2 seconds
- [ ] Image upload and processing < 10 seconds
- [ ] Look generation < 30 seconds
- [ ] Database query performance acceptable

### Security Tests
- [ ] HTTPS enforced
- [ ] Security headers present
- [ ] Authentication properly secured
- [ ] API endpoints protected
- [ ] File upload restrictions working
- [ ] Rate limiting functional

### Business Logic Tests
- [ ] Free user limits enforced (20 swipes/day)
- [ ] Pro user benefits active
- [ ] Affiliate tracking recording clicks
- [ ] Conversion tracking working
- [ ] GDPR compliance active
- [ ] Analytics data collecting

## Monitoring Setup

### Vercel Dashboard
- [ ] Function logs monitoring
- [ ] Error rate alerts configured
- [ ] Performance monitoring active
- [ ] Usage limits monitored

### External Monitoring
- [ ] Uptime monitoring configured
- [ ] Error tracking (Sentry) active
- [ ] Business metrics dashboard
- [ ] Database performance monitoring

### Alerts Configuration
- [ ] High error rate alerts
- [ ] Slow response time alerts
- [ ] n8n webhook failure alerts
- [ ] Database connection alerts
- [ ] GDPR cleanup failure alerts
- [ ] Payment processing alerts

## Rollback Plan

### If Deployment Fails
1. Check Vercel deployment logs
2. Verify environment variables
3. Test database connectivity
4. Check external service availability
5. Rollback to previous deployment if needed

### Rollback Steps
```bash
# Get previous deployment URL from Vercel dashboard
# Promote previous deployment to production
vercel promote [previous-deployment-url] --scope [team]
```

### Emergency Contacts
- [ ] Development team contact info ready
- [ ] Vercel support contact (if Pro plan)
- [ ] Database provider support
- [ ] External service providers (n8n, Stripe)

## Post-Launch Monitoring

### First 24 Hours
- [ ] Monitor error rates closely
- [ ] Check user registration flow
- [ ] Verify payment processing
- [ ] Monitor n8n webhook success rate
- [ ] Check GDPR cleanup execution
- [ ] Monitor database performance

### First Week
- [ ] Analyze user behavior patterns
- [ ] Monitor conversion rates
- [ ] Check affiliate tracking accuracy
- [ ] Review performance metrics
- [ ] Optimize based on real usage data

### Ongoing Maintenance
- [ ] Weekly performance reviews
- [ ] Monthly security updates
- [ ] Quarterly dependency updates
- [ ] Regular backup verification
- [ ] Continuous monitoring of business metrics

## Troubleshooting Common Issues

### Database Connection Issues
- Verify DATABASE_URL format
- Check database server accessibility
- Verify connection pooling settings
- Check Prisma client generation

### n8n Webhook Issues
- Verify webhook URL accessibility
- Check n8n instance health
- Verify API key configuration
- Test webhook manually

### Stripe Integration Issues
- Verify webhook endpoint configuration
- Check webhook secret configuration
- Test payment flow in test mode first
- Verify product and price IDs

### Performance Issues
- Check function timeout settings
- Monitor memory usage
- Optimize database queries
- Review caching strategy

### GDPR Compliance Issues
- Verify cleanup job scheduling
- Check S3 deletion permissions
- Monitor cleanup logs
- Test manual deletion flow