#!/usr/bin/env node

/**
 * Comprehensive Test Runner Script
 * 
 * This script runs the complete test suite with different configurations
 * for unit tests, integration tests, and E2E tests.
 */

const { execSync } = require('child_process')
const path = require('path')

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
}

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`)
}

function runCommand(command, description) {
  log(`\n${colors.blue}▶ ${description}${colors.reset}`)
  log(`${colors.cyan}Running: ${command}${colors.reset}`)
  
  try {
    execSync(command, { 
      stdio: 'inherit',
      cwd: process.cwd()
    })
    log(`${colors.green}✓ ${description} completed successfully${colors.reset}`)
    return true
  } catch (error) {
    log(`${colors.red}✗ ${description} failed${colors.reset}`)
    return false
  }
}

function main() {
  const args = process.argv.slice(2)
  const testType = args[0] || 'all'
  
  log(`${colors.bright}🧪 FaceFlip Test Suite Runner${colors.reset}`)
  log(`${colors.yellow}Test Type: ${testType}${colors.reset}`)
  
  let success = true
  
  switch (testType) {
    case 'unit':
      log(`\n${colors.magenta}Running Unit Tests Only${colors.reset}`)
      success = runCommand(
        'jest --testPathPatterns="__tests__/(components|lib|hooks)" --coverage=false',
        'Unit Tests'
      )
      break
      
    case 'integration':
      log(`\n${colors.magenta}Running Integration Tests Only${colors.reset}`)
      success = runCommand(
        'jest --testPathPatterns="__tests__/integration" --coverage=false',
        'Integration Tests'
      )
      break
      
    case 'e2e':
      log(`\n${colors.magenta}Running E2E Tests Only${colors.reset}`)
      success = runCommand(
        'jest --testPathPatterns="__tests__/e2e" --coverage=false',
        'E2E Tests'
      )
      break
      
    case 'api':
      log(`\n${colors.magenta}Running API Tests Only${colors.reset}`)
      success = runCommand(
        'jest --testPathPatterns="__tests__/api" --coverage=false',
        'API Tests'
      )
      break
      
    case 'coverage':
      log(`\n${colors.magenta}Running All Tests with Coverage${colors.reset}`)
      success = runCommand(
        'jest --coverage --coverageReporters=text --coverageReporters=html',
        'Full Test Suite with Coverage'
      )
      break
      
    case 'ci':
      log(`\n${colors.magenta}Running CI Test Suite${colors.reset}`)
      
      // Run tests in CI mode with specific configurations
      const ciTests = [
        {
          command: 'jest --testPathPatterns="__tests__/(components|lib|hooks)" --coverage=false --maxWorkers=2',
          description: 'Unit Tests (CI)'
        },
        {
          command: 'jest --testPathPatterns="__tests__/api" --coverage=false --maxWorkers=2',
          description: 'API Tests (CI)'
        },
        {
          command: 'jest --testPathPatterns="__tests__/integration" --coverage=false --maxWorkers=2',
          description: 'Integration Tests (CI)'
        },
        {
          command: 'jest --testPathPatterns="__tests__/e2e" --coverage=false --maxWorkers=2',
          description: 'E2E Tests (CI)'
        }
      ]
      
      for (const test of ciTests) {
        if (!runCommand(test.command, test.description)) {
          success = false
          break
        }
      }
      break
      
    case 'watch':
      log(`\n${colors.magenta}Running Tests in Watch Mode${colors.reset}`)
      success = runCommand(
        'jest --watch --coverage=false',
        'Watch Mode Tests'
      )
      break
      
    case 'all':
    default:
      log(`\n${colors.magenta}Running Complete Test Suite${colors.reset}`)
      
      const allTests = [
        {
          command: 'jest --testPathPatterns="__tests__/(components|lib|hooks)" --coverage=false',
          description: 'Unit Tests'
        },
        {
          command: 'jest --testPathPatterns="__tests__/api" --coverage=false',
          description: 'API Tests'
        },
        {
          command: 'jest --testPathPatterns="__tests__/integration" --coverage=false',
          description: 'Integration Tests'
        },
        {
          command: 'jest --testPathPatterns="__tests__/e2e" --coverage=false',
          description: 'E2E Tests'
        }
      ]
      
      for (const test of allTests) {
        if (!runCommand(test.command, test.description)) {
          success = false
          break
        }
      }
      
      if (success) {
        log(`\n${colors.green}🎉 All tests passed! Running final coverage report...${colors.reset}`)
        runCommand(
          'jest --coverage --coverageReporters=text-summary',
          'Coverage Summary'
        )
      }
      break
  }
  
  // Final result
  if (success) {
    log(`\n${colors.green}${colors.bright}✅ Test suite completed successfully!${colors.reset}`)
    process.exit(0)
  } else {
    log(`\n${colors.red}${colors.bright}❌ Test suite failed!${colors.reset}`)
    process.exit(1)
  }
}

// Show usage if help is requested
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  log(`${colors.bright}FaceFlip Test Suite Runner${colors.reset}`)
  log(`\nUsage: node scripts/run-tests.js [test-type]`)
  log(`\nTest Types:`)
  log(`  ${colors.cyan}all${colors.reset}         - Run all tests (default)`)
  log(`  ${colors.cyan}unit${colors.reset}        - Run unit tests only`)
  log(`  ${colors.cyan}integration${colors.reset} - Run integration tests only`)
  log(`  ${colors.cyan}e2e${colors.reset}         - Run E2E tests only`)
  log(`  ${colors.cyan}api${colors.reset}         - Run API tests only`)
  log(`  ${colors.cyan}coverage${colors.reset}    - Run all tests with coverage`)
  log(`  ${colors.cyan}ci${colors.reset}          - Run tests in CI mode`)
  log(`  ${colors.cyan}watch${colors.reset}       - Run tests in watch mode`)
  log(`\nExamples:`)
  log(`  ${colors.yellow}npm run test:unit${colors.reset}`)
  log(`  ${colors.yellow}npm run test:coverage${colors.reset}`)
  log(`  ${colors.yellow}node scripts/run-tests.js integration${colors.reset}`)
  process.exit(0)
}

main()