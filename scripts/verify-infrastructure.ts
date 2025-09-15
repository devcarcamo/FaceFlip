#!/usr/bin/env tsx

/**
 * Infrastructure Verification Script
 * Tests database connection, KV storage, and other critical components
 */

import { PrismaClient } from '@prisma/client'
import { kvStore } from '../src/lib/kv'

const prisma = new PrismaClient()

async function verifyDatabase() {
  console.log('🔍 Testing database connection...')
  try {
    await prisma.$queryRaw`SELECT 1`
    console.log('✅ Database connection successful')
    return true
  } catch (error) {
    console.error('❌ Database connection failed:', error)
    return false
  }
}

async function verifyKVStorage() {
  console.log('🔍 Testing KV storage...')
  try {
    const testKey = `test:${Date.now()}`
    const testData = { message: 'Hello KV!', timestamp: Date.now() }
    
    // Test hset/hget
    await kvStore.hset(testKey, testData)
    const retrieved = await kvStore.hget(testKey)
    
    if (JSON.stringify(retrieved) === JSON.stringify(testData)) {
      console.log('✅ KV storage hset/hget working')
    } else {
      throw new Error('Data mismatch in hset/hget')
    }
    
    // Test list operations
    const listKey = `list:${Date.now()}`
    await kvStore.lpush(listKey, 'item1')
    await kvStore.lpush(listKey, 'item2')
    const listItems = await kvStore.lrange(listKey, 0, -1)
    
    if (listItems.length === 2) {
      console.log('✅ KV storage list operations working')
    } else {
      throw new Error('List operations failed')
    }
    
    // Test set operations
    const setKey = `set:${Date.now()}`
    await kvStore.sadd(setKey, 'value1')
    await kvStore.sadd(setKey, 'value2')
    const poppedValues = await kvStore.spop(setKey, 1)
    
    if (poppedValues.length === 1) {
      console.log('✅ KV storage set operations working')
    } else {
      throw new Error('Set operations failed')
    }
    
    // Cleanup
    await kvStore.del(testKey)
    await kvStore.del(listKey)
    await kvStore.del(setKey)
    
    return true
  } catch (error) {
    console.error('❌ KV storage test failed:', error)
    return false
  }
}

async function verifyPrismaModels() {
  console.log('🔍 Testing Prisma models...')
  try {
    // Test creating a user with new fields
    const testUser = await prisma.user.create({
      data: {
        email: `test-${Date.now()}@example.com`,
        name: 'Test User',
        isPro: false,
        dailySwipes: 0
      }
    })
    
    console.log('✅ User model with new fields working')
    
    // Test creating a session
    const testSession = await prisma.session.create({
      data: {
        uid: `test-${Date.now()}`,
        userId: testUser.id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      }
    })
    
    console.log('✅ Session model working')
    
    // Cleanup
    await prisma.session.delete({ where: { id: testSession.id } })
    await prisma.user.delete({ where: { id: testUser.id } })
    
    return true
  } catch (error) {
    console.error('❌ Prisma models test failed:', error)
    return false
  }
}

async function main() {
  console.log('🚀 Starting infrastructure verification...\n')
  
  const results = {
    database: await verifyDatabase(),
    kvStorage: await verifyKVStorage(),
    prismaModels: await verifyPrismaModels()
  }
  
  console.log('\n📊 Verification Results:')
  console.log('Database:', results.database ? '✅' : '❌')
  console.log('KV Storage:', results.kvStorage ? '✅' : '❌')
  console.log('Prisma Models:', results.prismaModels ? '✅' : '❌')
  
  const allPassed = Object.values(results).every(result => result)
  
  if (allPassed) {
    console.log('\n🎉 All infrastructure components are working correctly!')
    process.exit(0)
  } else {
    console.log('\n💥 Some infrastructure components failed. Please check the errors above.')
    process.exit(1)
  }
}

main()
  .catch((error) => {
    console.error('💥 Verification script failed:', error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })