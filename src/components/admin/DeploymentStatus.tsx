'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { RefreshCw, AlertTriangle, CheckCircle, XCircle } from 'lucide-react'

interface HealthCheck {
  timestamp: string
  status: 'healthy' | 'unhealthy'
  checks: {
    database: { status: string; responseTime: number; error?: string }
    kv: { status: string; responseTime: number; error?: string }
    n8n: { status: string; responseTime: number; error?: string }
    s3: { status: string; responseTime: number; error?: string }
  }
}

export function DeploymentStatus() {
  const [healthData, setHealthData] = useState<HealthCheck | null>(null)
  const [loading, setLoading] = useState(false)
  const [lastChecked, setLastChecked] = useState<Date | null>(null)

  const fetchHealthData = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/health')
      const data = await response.json()
      setHealthData(data)
      setLastChecked(new Date())
    } catch (error) {
      console.error('Failed to fetch health data:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHealthData()
    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchHealthData, 30000)
    return () => clearInterval(interval)
  }, [])

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'unhealthy':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'bg-green-100 text-green-800'
      case 'unhealthy':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-yellow-100 text-yellow-800'
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Deployment Status</CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchHealthData}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>
      <CardContent>
        {healthData ? (
          <div className="space-y-4">
            {/* Overall Status */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Overall Status</span>
              <Badge className={getStatusColor(healthData.status)}>
                {getStatusIcon(healthData.status)}
                <span className="ml-1 capitalize">{healthData.status}</span>
              </Badge>
            </div>

            {/* Individual Service Status */}
            <div className="space-y-2">
              <h4 className="text-sm font-medium text-gray-700">Services</h4>
              
              {Object.entries(healthData.checks).map(([service, check]) => (
                <div key={service} className="flex items-center justify-between py-1">
                  <div className="flex items-center space-x-2">
                    {getStatusIcon(check.status)}
                    <span className="text-sm capitalize">{service}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-gray-500">
                      {check.responseTime}ms
                    </span>
                    <Badge 
                      variant="outline" 
                      className={`text-xs ${getStatusColor(check.status)}`}
                    >
                      {check.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>

            {/* Error Details */}
            {Object.entries(healthData.checks).some(([_, check]) => check.error) && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-red-700">Errors</h4>
                {Object.entries(healthData.checks)
                  .filter(([_, check]) => check.error)
                  .map(([service, check]) => (
                    <div key={service} className="text-xs text-red-600 bg-red-50 p-2 rounded">
                      <strong>{service}:</strong> {check.error}
                    </div>
                  ))}
              </div>
            )}

            {/* Last Checked */}
            {lastChecked && (
              <div className="text-xs text-gray-500 pt-2 border-t">
                Last checked: {lastChecked.toLocaleTimeString()}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center py-8">
            <div className="text-sm text-gray-500">
              {loading ? 'Loading health data...' : 'No health data available'}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default DeploymentStatus