'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { TrendingUp, Users, MousePointer, ShoppingCart } from 'lucide-react'

interface DateRange {
  from: Date | undefined
  to: Date | undefined
}

interface BusinessMetricsChartProps {
  dateRange: DateRange
}

interface ChartDataPoint {
  date: string
  users: number
  swipes: number
  likes: number
  clicks: number
  conversions: number
  revenue: number
}

export function BusinessMetricsChart({ dateRange }: BusinessMetricsChartProps) {
  const [chartData, setChartData] = useState<ChartDataPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [chartType, setChartType] = useState<'line' | 'bar'>('line')
  const [metric, setMetric] = useState<string>('users')

  // Generate mock data for demonstration
  // In a real app, this would fetch from an API endpoint
  const generateMockData = (): ChartDataPoint[] => {
    const data: ChartDataPoint[] = []
    const days = 30
    
    for (let i = days; i >= 0; i--) {
      const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
      const baseUsers = Math.floor(Math.random() * 50) + 20
      const baseSwipes = baseUsers * (Math.floor(Math.random() * 10) + 5)
      const baseLikes = Math.floor(baseSwipes * (0.3 + Math.random() * 0.4))
      const baseClicks = Math.floor(baseLikes * (0.1 + Math.random() * 0.2))
      const baseConversions = Math.floor(baseClicks * (0.05 + Math.random() * 0.15))
      const baseRevenue = baseConversions * (50 + Math.random() * 100)

      data.push({
        date: date.toISOString().split('T')[0],
        users: baseUsers,
        swipes: baseSwipes,
        likes: baseLikes,
        clicks: baseClicks,
        conversions: baseConversions,
        revenue: Math.round(baseRevenue * 100) / 100
      })
    }
    
    return data
  }

  useEffect(() => {
    setLoading(true)
    // Simulate API call
    setTimeout(() => {
      setChartData(generateMockData())
      setLoading(false)
    }, 500)
  }, [dateRange])

  const getMetricConfig = (metricKey: string) => {
    const configs = {
      users: {
        label: 'Daily Active Users',
        color: '#8884d8',
        icon: Users
      },
      swipes: {
        label: 'Daily Swipes',
        color: '#82ca9d',
        icon: TrendingUp
      },
      likes: {
        label: 'Daily Likes',
        color: '#ffc658',
        icon: TrendingUp
      },
      clicks: {
        label: 'Daily Clicks',
        color: '#ff7300',
        icon: MousePointer
      },
      conversions: {
        label: 'Daily Conversions',
        color: '#8dd1e1',
        icon: ShoppingCart
      },
      revenue: {
        label: 'Daily Revenue (€)',
        color: '#d084d0',
        icon: ShoppingCart
      }
    }
    return configs[metricKey as keyof typeof configs] || configs.users
  }

  const formatTooltipValue = (value: number, name: string) => {
    if (name.includes('Revenue')) {
      return [`€${value.toFixed(2)}`, name]
    }
    return [value.toLocaleString(), name]
  }

  const formatYAxisTick = (value: number) => {
    if (metric === 'revenue') {
      return `€${value}`
    }
    if (value >= 1000) {
      return `${(value / 1000).toFixed(1)}K`
    }
    return value.toString()
  }

  const config = getMetricConfig(metric)
  const Icon = config.icon

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Business Metrics Over Time
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Icon className="h-5 w-5" />
              {config.label} Over Time
            </CardTitle>
            <CardDescription>
              Track key metrics across the selected date range
            </CardDescription>
          </div>
          
          <div className="flex gap-2">
            <Select value={metric} onValueChange={setMetric}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="users">Users</SelectItem>
                <SelectItem value="swipes">Swipes</SelectItem>
                <SelectItem value="likes">Likes</SelectItem>
                <SelectItem value="clicks">Clicks</SelectItem>
                <SelectItem value="conversions">Conversions</SelectItem>
                <SelectItem value="revenue">Revenue</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={chartType} onValueChange={(value) => setChartType(value as 'line' | 'bar')}>
              <SelectTrigger className="w-[100px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="line">Line</SelectItem>
                <SelectItem value="bar">Bar</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[400px]">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'line' ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => new Date(value).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })}
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatYAxisTick}
                />
                <Tooltip 
                  labelFormatter={(value) => new Date(value).toLocaleDateString('es-ES', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                  formatter={formatTooltipValue}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey={metric} 
                  stroke={config.color} 
                  strokeWidth={2}
                  name={config.label}
                  dot={{ fill: config.color, strokeWidth: 2, r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            ) : (
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => new Date(value).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })}
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatYAxisTick}
                />
                <Tooltip 
                  labelFormatter={(value) => new Date(value).toLocaleDateString('es-ES', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                  formatter={formatTooltipValue}
                />
                <Legend />
                <Bar 
                  dataKey={metric} 
                  fill={config.color}
                  name={config.label}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}