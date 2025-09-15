import { db } from './db'
import { User } from '@prisma/client'
import { getSubscriptionStatus } from './subscription'

export interface UsageLimits {
  dailySwipes: number
  maxDailySwipes: number
  canSwipe: boolean
  resetsAt: Date
}

export const FREE_DAILY_SWIPE_LIMIT = 20

// Check if user can swipe and get current usage
export async function getUserUsageLimits(userId: string): Promise<UsageLimits> {
  const user = await db.user.findUnique({
    where: { id: userId }
  })

  if (!user) {
    throw new Error('User not found')
  }

  // Check real-time Pro status
  try {
    const subscriptionStatus = await getSubscriptionStatus(userId)
    if (subscriptionStatus.isPro) {
      return {
        dailySwipes: user.dailySwipes,
        maxDailySwipes: -1, // -1 indicates unlimited
        canSwipe: true,
        resetsAt: getNextMidnight()
      }
    }
  } catch (error) {
    console.error('Error checking subscription status, falling back to database:', error)
    // Fall back to database check
    if (user.isPro && user.proExpiresAt && user.proExpiresAt > new Date()) {
      return {
        dailySwipes: user.dailySwipes,
        maxDailySwipes: -1, // -1 indicates unlimited
        canSwipe: true,
        resetsAt: getNextMidnight()
      }
    }
  }

  // Check if we need to reset daily counter
  const today = new Date()
  const lastSwipeDate = new Date(user.lastSwipeDate)
  const isNewDay = !isSameDay(today, lastSwipeDate)

  let currentDailySwipes = user.dailySwipes
  if (isNewDay) {
    currentDailySwipes = 0
    // Reset will be handled when user actually swipes
  }

  return {
    dailySwipes: currentDailySwipes,
    maxDailySwipes: FREE_DAILY_SWIPE_LIMIT,
    canSwipe: currentDailySwipes < FREE_DAILY_SWIPE_LIMIT,
    resetsAt: getNextMidnight()
  }
}

// Check usage limits for anonymous sessions
export async function getSessionUsageLimits(sessionId: string): Promise<UsageLimits> {
  // For anonymous users, we'll track in KV store
  const kvStore = await import('@/lib/kv').then(m => m.kvStore)
  
  const today = new Date().toISOString().split('T')[0] // YYYY-MM-DD
  const key = `session_swipes:${sessionId}:${today}`
  
  const currentSwipes = await kvStore.get(key) || 0
  
  return {
    dailySwipes: Number(currentSwipes),
    maxDailySwipes: FREE_DAILY_SWIPE_LIMIT,
    canSwipe: Number(currentSwipes) < FREE_DAILY_SWIPE_LIMIT,
    resetsAt: getNextMidnight()
  }
}

// Increment swipe count for authenticated user
export async function incrementUserSwipeCount(userId: string): Promise<UsageLimits> {
  const user = await db.user.findUnique({
    where: { id: userId }
  })

  if (!user) {
    throw new Error('User not found')
  }

  const today = new Date()
  const lastSwipeDate = new Date(user.lastSwipeDate)
  const isNewDay = !isSameDay(today, lastSwipeDate)

  // Reset counter if it's a new day
  const newDailySwipes = isNewDay ? 1 : user.dailySwipes + 1

  await db.user.update({
    where: { id: userId },
    data: {
      dailySwipes: newDailySwipes,
      lastSwipeDate: today
    }
  })

  return getUserUsageLimits(userId)
}

// Increment swipe count for anonymous session
export async function incrementSessionSwipeCount(sessionId: string): Promise<UsageLimits> {
  const kvStore = await import('@/lib/kv').then(m => m.kvStore)
  
  const today = new Date().toISOString().split('T')[0] // YYYY-MM-DD
  const key = `session_swipes:${sessionId}:${today}`
  
  // Increment with expiration (expires at end of day)
  const currentSwipes = await kvStore.get(key) || 0
  const newCount = Number(currentSwipes) + 1
  
  // Set expiration to end of day
  const endOfDay = getNextMidnight()
  const ttlSeconds = Math.floor((endOfDay.getTime() - Date.now()) / 1000)
  
  await kvStore.setex(key, ttlSeconds, newCount)
  
  return getSessionUsageLimits(sessionId)
}

// Helper functions
function isSameDay(date1: Date, date2: Date): boolean {
  return date1.toDateString() === date2.toDateString()
}

function getNextMidnight(): Date {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)
  return tomorrow
}

// Check if user is Pro and subscription is active
export function isUserPro(user: User): boolean {
  return user.isPro && user.proExpiresAt && user.proExpiresAt > new Date()
}