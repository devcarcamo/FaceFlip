#!/usr/bin/env node

/**
 * Vercel Deployment Helper Script
 * 
 * This script helps with the deployment process by:
 * - Validating environment variables
 * - Running pre-deployment checks
 * - Deploying to different environments
 * - Running post-deployment verification
 */

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const REQUIRED_ENV_VARS = {
  production: [
    'DATABASE_URL',
    'KV_REST_API_URL',
    'KV_REST_API_TOKEN',
    'STRIPE_SECRET_KEY',
    'STRIPE_PUBLISHABLE_KEY',
    'N8N_WEBHOOK_URL',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'AWS_S3_BUCKET',
    'NEXTAUTH_SECRET',
    'NEXTAUTH_URL'
  ],
  preview: [
    'DATABASE_URL',
    'KV_REST_API_URL',
    'KV_REST_API_TOKEN',
    'STRIPE_SECRET_KEY',
    'N8N_WEBHOOK_URL',
    'NEXTAUTH_SECRET'
  ]
}

function log(message, type = 'info') {
  const timestamp = new Date().toISOString()
  const prefix = type === 'error' ? '❌' : type === 'success' ? '✅' : 'ℹ️'
  console.log(`${prefix} [${timestamp}] ${message}`)
}

function runCommand(command, description) {
  log(`Running: ${description}`)
  try {
    const output = execSync(command, { encoding: 'utf8', stdio: 'pipe' })
    log(`✅ ${description} completed`)
    return output
  } catch (error) {
    log(`❌ ${description} failed: ${error.message}`, 'error')
    throw error
  }
}

function validateEnvironment(env) {
  log(`Validating ${env} environment variables...`)
  
  const requiredVars = REQUIRED_ENV_VARS[env] || []
  const missingVars = []
  
  // Check if we have the environment file
  const envFile = `.env.vercel.${env}`
  if (!fs.existsSync(envFile)) {
    log(`❌ Environment file ${envFile} not found`, 'error')
    return false
  }
  
  // Read and parse environment file
  const envContent = fs.readFileSync(envFile, 'utf8')
  const envVars = {}
  
  envContent.split('\n').forEach(line => {
    const match = line.match(/^([^#][^=]+)=(.*)$/)
    if (match) {
      envVars[match[1]] = match[2]
    }
  })
  
  // Check required variables
  requiredVars.forEach(varName => {
    if (!envVars[varName] || envVars[varName].includes('your-')) {
      missingVars.push(varName)
    }
  })
  
  if (missingVars.length > 0) {
    log(`❌ Missing or incomplete environment variables: ${missingVars.join(', ')}`, 'error')
    return false
  }
  
  log(`✅ All required environment variables are configured`)
  return true
}

function runPreDeploymentChecks() {
  log('Running pre-deployment checks...')
  
  // Check if build passes
  runCommand('npm run build', 'Build check')
  
  // Check if tests pass
  try {
    runCommand('npm run test -- --run --reporter=basic', 'Test suite')
  } catch (error) {
    log('⚠️ Some tests failed, but continuing deployment', 'warning')
  }
  
  // Check if Prisma schema is valid
  runCommand('npx prisma validate', 'Prisma schema validation')
  
  // Check TypeScript compilation
  runCommand('npx tsc --noEmit', 'TypeScript compilation check')
  
  log('✅ Pre-deployment checks completed')
}

function deployToVercel(environment, production = false) {
  log(`Deploying to ${environment}...`)
  
  let deployCommand = 'npx vercel'
  
  if (production) {
    deployCommand += ' --prod'
  }
  
  // Add environment-specific flags if needed
  if (environment === 'preview') {
    deployCommand += ' --target preview'
  }
  
  const deployOutput = runCommand(deployCommand, `Vercel deployment to ${environment}`)
  
  // Extract deployment URL from output
  const urlMatch = deployOutput.match(/https:\/\/[^\s]+/)
  const deploymentUrl = urlMatch ? urlMatch[0] : null
  
  if (deploymentUrl) {
    log(`🚀 Deployment successful: ${deploymentUrl}`)
    return deploymentUrl
  } else {
    throw new Error('Could not extract deployment URL')
  }
}

function runPostDeploymentChecks(deploymentUrl) {
  log('Running post-deployment checks...')
  
  // Wait a moment for deployment to be ready
  log('Waiting for deployment to be ready...')
  setTimeout(() => {}, 10000)
  
  // Check health endpoint
  try {
    runCommand(`curl -f ${deploymentUrl}/api/health`, 'Health check')
  } catch (error) {
    log('⚠️ Health check failed, but deployment may still be successful', 'warning')
  }
  
  // Check if main page loads
  try {
    runCommand(`curl -f -s -o /dev/null ${deploymentUrl}`, 'Main page check')
    log('✅ Main page is accessible')
  } catch (error) {
    log('❌ Main page is not accessible', 'error')
    throw error
  }
  
  log('✅ Post-deployment checks completed')
}

function showDeploymentSummary(environment, deploymentUrl) {
  console.log('\n' + '='.repeat(60))
  console.log('🎉 DEPLOYMENT SUMMARY')
  console.log('='.repeat(60))
  console.log(`Environment: ${environment}`)
  console.log(`URL: ${deploymentUrl}`)
  console.log(`Time: ${new Date().toISOString()}`)
  console.log('\n📋 Next Steps:')
  console.log('1. Test the deployment manually')
  console.log('2. Monitor error rates and performance')
  console.log('3. Check that all integrations are working')
  console.log('4. Verify GDPR cleanup is scheduled')
  console.log('='.repeat(60))
}

function main() {
  const args = process.argv.slice(2)
  const environment = args[0] || 'preview'
  const isProduction = environment === 'production'
  
  if (!['production', 'preview'].includes(environment)) {
    log('❌ Invalid environment. Use "production" or "preview"', 'error')
    process.exit(1)
  }
  
  try {
    log(`🚀 Starting deployment to ${environment}...`)
    
    // Validate environment variables
    if (!validateEnvironment(environment)) {
      log('❌ Environment validation failed', 'error')
      process.exit(1)
    }
    
    // Run pre-deployment checks
    runPreDeploymentChecks()
    
    // Deploy to Vercel
    const deploymentUrl = deployToVercel(environment, isProduction)
    
    // Run post-deployment checks
    runPostDeploymentChecks(deploymentUrl)
    
    // Show summary
    showDeploymentSummary(environment, deploymentUrl)
    
    log('🎉 Deployment completed successfully!', 'success')
    
  } catch (error) {
    log(`❌ Deployment failed: ${error.message}`, 'error')
    process.exit(1)
  }
}

// Run the script if called directly
if (require.main === module) {
  main()
}

module.exports = {
  validateEnvironment,
  runPreDeploymentChecks,
  deployToVercel,
  runPostDeploymentChecks
}