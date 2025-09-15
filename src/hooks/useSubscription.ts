'use client'

import { useState, useEffect } from 'react'

interface SubscriptionStatus {
  isPro: boolean
  expiresAt?: Date
  cancelAtPeriodEnd: boolean
  stripeSubscriptionId?: string
  status?: string
}

export function useSubscription() {
  const [status, setStatus] = useState<SubscriptionStatus | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadSubscriptionStatus()
  }, [])

  const loadSubscriptionStatus = async () => {
    try {
      setIsLoading(true)
      setError(null)
      
      const response = await fetch('/api/subscription/status')
      
      if (response.ok) {
        const data = await response.json()
        setStatus(data.status)
      } else if (response.status === 401) {
        // User not authenticated, assume free user
        setStatus({
          isPro: false,
          cancelAtPeriodEnd: false
        })
      } else {
        throw new Error('Failed to load subscription status')
      }
    } catch (err) {
      console.error('Error loading subscription status:', err)
      setError(err instanceof Error ? err.message : 'Unknown error')
      // Default to free user on error
      setStatus({
        isPro: false,
        cancelAtPeriodEnd: false
      })
    } finally {
      setIsLoading(false)
    }
  }

  const refresh = () => {
    loadSubscriptionStatus()
  }

  const syncWithStripe = async () => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/subscription/status?sync=true')
      
      if (response.ok) {
        const data = await response.json()
        setStatus(data.status)
      }
    } catch (err) {
      console.error('Error syncing subscription status:', err)
      setError(err instanceof Error ? err.message : 'Sync failed')
    } finally {
      setIsLoading(false)
    }
  }

  return {
    status,
    isLoading,
    error,
    refresh,
    syncWithStripe,
    isPro: status?.isPro || false
  }
}