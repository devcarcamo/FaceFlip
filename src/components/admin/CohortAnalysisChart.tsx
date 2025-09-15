'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts'
import { Users, TrendingUp, Calendar } from 'lucide-react'

interface CohortData {
  cohortMonth: string
  totalUsers: number
  activeUsers: number
  retentionRate: number
}

export function CohortAnalysisChart() {
  const [cohortData, setCohortData] = useState<CohortData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCohortData = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch('/api/metrics/cohorts')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch cohort data')
      }

      setCohortData(data.data.cohorts)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCohortData()
  }, [])

  const formatTooltipValue = (value: number, name: string) => {
    if (name === 'Retention Rate') {
      return [`${value.toFixed(1)}%`, name]
    }
    return [value.toLocaleString(), name]
  }

  const formatYAxisTick = (value: number) => {
    return `${value}%`
  }

  const getRetentionColor = (rate: number): string => {
    if (rate >= 70) return '#22c55e' // green
    if (rate >= 50) return '#eab308' // yellow
    if (rate >= 30) return '#f97316' // orange
    return '#ef4444' // red
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            User Cohort Analysis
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

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            User Cohort Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-red-600">
            <p>Error loading cohort data: {error}</p>
            <Button onClick={fetchCohortData} className="mt-4">
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Retention Rate Chart */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                User Retention by Cohort
              </CardTitle>
              <CardDescription>
                Percentage of users from each signup month who are still active
              </CardDescription>
            </div>
            <Button onClick={fetchCohortData} disabled={loading}>
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {cohortData.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No cohort data available yet</p>
              <p className="text-sm">Data will appear here once you have users from multiple months</p>
            </div>
          ) : (
            <div className="h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cohortData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="cohortMonth" 
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => {
                      const [year, month] = value.split('-')
                      const date = new Date(parseInt(year), parseInt(month) - 1)
                      return date.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' })
                    }}
                  />
                  <YAxis 
                    tick={{ fontSize: 12 }}
                    tickFormatter={formatYAxisTick}
                    domain={[0, 100]}
                  />
                  <Tooltip 
                    labelFormatter={(value) => {
                      const [year, month] = value.split('-')
                      const date = new Date(parseInt(year), parseInt(month) - 1)
                      return `Cohort: ${date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}`
                    }}
                    formatter={formatTooltipValue}
                  />
                  <Legend />
                  <Bar 
                    dataKey="retentionRate" 
                    name="Retention Rate"
                    radius={[4, 4, 0, 0]}
                  >
                    {cohortData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={getRetentionColor(entry.retentionRate)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cohort Summary Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Cohort Summary
          </CardTitle>
          <CardDescription>
            Detailed breakdown of user cohorts and retention
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cohortData.length === 0 ? (
            <div className="text-center text-muted-foreground py-4">
              <p>No cohort data available</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-4">Cohort Month</th>
                    <th className="text-right py-2 px-4">Total Users</th>
                    <th className="text-right py-2 px-4">Active Users</th>
                    <th className="text-right py-2 px-4">Retention Rate</th>
                    <th className="text-center py-2 px-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {cohortData.map((cohort, index) => (
                    <tr key={cohort.cohortMonth} className="border-b">
                      <td className="py-2 px-4 font-medium">
                        {new Date(cohort.cohortMonth + '-01').toLocaleDateString('es-ES', { 
                          month: 'long', 
                          year: 'numeric' 
                        })}
                      </td>
                      <td className="py-2 px-4 text-right">
                        {cohort.totalUsers.toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-right">
                        {cohort.activeUsers.toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-right font-medium">
                        {cohort.retentionRate.toFixed(1)}%
                      </td>
                      <td className="py-2 px-4 text-center">
                        <span 
                          className={`inline-block w-3 h-3 rounded-full`}
                          style={{ backgroundColor: getRetentionColor(cohort.retentionRate) }}
                          title={`${cohort.retentionRate.toFixed(1)}% retention`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}