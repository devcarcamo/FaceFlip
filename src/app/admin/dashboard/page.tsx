'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CalendarIcon, Users, TrendingUp, DollarSign, Target, Eye, MousePointer, ShoppingCart } from 'lucide-react'
import { BusinessMetricsChart } from '@/components/admin/BusinessMetricsChart'
import { TopLooksTable } from '@/components/admin/TopLooksTable'
import { CohortAnalysisChart } from '@/components/admin/CohortAnalysisChart'
import { KPICard } from '@/components/admin/KPICard'
import { DateRangePicker } from '@/components/admin/DateRangePicker'
import { DeploymentStatus } from '@/components/admin/DeploymentStatus'

interface BusinessMetrics {
  dailyActiveUsers: number
  monthlyActiveUsers: number
  totalUsers: number
  totalSwipes: number
  totalLikes: number
  totalClicks: number
  totalConversions: number
  overallLikeRate: number
  overallClickThroughRate: number
  overallConversionRate: number
  avgDecisionTime: number
  revenue: number
  avgRevenuePerUser: number
}

interface DateRange {
  from: Date | undefined
  to: Date | undefined
}

export default function AdminDashboard() {
  const [metrics, setMetrics] = useState<BusinessMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dateRange, setDateRange] = useState<DateRange>({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
    to: new Date()
  })
  const [refreshInterval, setRefreshInterval] = useState<string>('manual')

  const fetchMetrics = async () => {
    try {
      setLoading(true)
      setError(null)

      const params = new URLSearchParams()
      if (dateRange.from) {
        params.append('startDate', dateRange.from.toISOString())
      }
      if (dateRange.to) {
        params.append('endDate', dateRange.to.toISOString())
      }

      const response = await fetch(`/api/metrics/business?${params}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch metrics')
      }

      setMetrics(data.data.metrics)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMetrics()
  }, [dateRange])

  useEffect(() => {
    if (refreshInterval === 'manual') return

    const interval = parseInt(refreshInterval) * 1000
    const timer = setInterval(fetchMetrics, interval)

    return () => clearInterval(timer)
  }, [refreshInterval, dateRange])

  const formatNumber = (num: number): string => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M'
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K'
    }
    return num.toString()
  }

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: 'EUR'
    }).format(amount)
  }

  const formatPercentage = (rate: number): string => {
    return `${rate.toFixed(1)}%`
  }

  const formatTime = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(1)}s`
  }

  if (loading && !metrics) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-red-600">
              <p>Error loading dashboard: {error}</p>
              <Button onClick={fetchMetrics} className="mt-4">
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">
            Monitor key business metrics and user engagement
          </p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-2">
          <DateRangePicker
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
          />
          
          <Select value={refreshInterval} onValueChange={setRefreshInterval}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Refresh" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Manual</SelectItem>
              <SelectItem value="30">30 seconds</SelectItem>
              <SelectItem value="60">1 minute</SelectItem>
              <SelectItem value="300">5 minutes</SelectItem>
            </SelectContent>
          </Select>
          
          <Button onClick={fetchMetrics} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Daily Active Users"
            value={formatNumber(metrics.dailyActiveUsers)}
            icon={Users}
            description="Users who swiped in last 24h"
            trend={metrics.dailyActiveUsers > 0 ? 'up' : 'neutral'}
          />
          
          <KPICard
            title="Monthly Active Users"
            value={formatNumber(metrics.monthlyActiveUsers)}
            icon={TrendingUp}
            description="Users who swiped in last 30 days"
            trend={metrics.monthlyActiveUsers > 0 ? 'up' : 'neutral'}
          />
          
          <KPICard
            title="Revenue"
            value={formatCurrency(metrics.revenue)}
            icon={DollarSign}
            description="Total revenue from conversions"
            trend={metrics.revenue > 0 ? 'up' : 'neutral'}
          />
          
          <KPICard
            title="Conversion Rate"
            value={formatPercentage(metrics.overallConversionRate)}
            icon={Target}
            description="Clicks to purchases"
            trend={metrics.overallConversionRate > 5 ? 'up' : metrics.overallConversionRate > 2 ? 'neutral' : 'down'}
          />
        </div>
      )}

      {/* Main Content Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="engagement">Engagement</TabsTrigger>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="cohorts">Cohorts</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Deployment Status */}
            <DeploymentStatus />
            
            <div className="lg:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* User Metrics */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  User Metrics
                </CardTitle>
                <CardDescription>
                  Total users and activity levels
                </CardDescription>
              </CardHeader>
              <CardContent>
                {metrics && (
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Total Users</span>
                      <span className="font-medium">{formatNumber(metrics.totalUsers)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Daily Active</span>
                      <span className="font-medium">{formatNumber(metrics.dailyActiveUsers)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Monthly Active</span>
                      <span className="font-medium">{formatNumber(metrics.monthlyActiveUsers)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Avg Revenue/User</span>
                      <span className="font-medium">{formatCurrency(metrics.avgRevenuePerUser)}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Engagement Metrics */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Engagement Metrics
                </CardTitle>
                <CardDescription>
                  User interaction and decision patterns
                </CardDescription>
              </CardHeader>
              <CardContent>
                {metrics && (
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Total Swipes</span>
                      <span className="font-medium">{formatNumber(metrics.totalSwipes)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Like Rate</span>
                      <span className="font-medium">{formatPercentage(metrics.overallLikeRate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Click-through Rate</span>
                      <span className="font-medium">{formatPercentage(metrics.overallClickThroughRate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Avg Decision Time</span>
                      <span className="font-medium">{formatTime(metrics.avgDecisionTime)}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            </div>
          </div>

          {/* Charts */}
          <BusinessMetricsChart dateRange={dateRange} />
        </TabsContent>

        <TabsContent value="engagement" className="space-y-4">
          <TopLooksTable />
        </TabsContent>

        <TabsContent value="revenue" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5" />
                  Revenue Overview
                </CardTitle>
              </CardHeader>
              <CardContent>
                {metrics && (
                  <div className="space-y-4">
                    <div className="text-2xl font-bold">
                      {formatCurrency(metrics.revenue)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Total revenue from {metrics.totalConversions} conversions
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MousePointer className="h-5 w-5" />
                  Click Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {metrics && (
                  <div className="space-y-4">
                    <div className="text-2xl font-bold">
                      {formatNumber(metrics.totalClicks)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {formatPercentage(metrics.overallClickThroughRate)} from {formatNumber(metrics.totalLikes)} likes
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Conversion Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {metrics && (
                  <div className="space-y-4">
                    <div className="text-2xl font-bold">
                      {formatPercentage(metrics.overallConversionRate)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {metrics.totalConversions} conversions from {formatNumber(metrics.totalClicks)} clicks
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="cohorts" className="space-y-4">
          <CohortAnalysisChart />
        </TabsContent>
      </Tabs>
    </div>
  )
}