'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Eye, Heart, MousePointer, TrendingUp, ExternalLink } from 'lucide-react'

interface TopLook {
  lookId: string
  description: string
  totalLikes: number
  totalClicks: number
  likeRate: number
  clickThroughRate: number
}

export function TopLooksTable() {
  const [topLooks, setTopLooks] = useState<TopLook[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [limit, setLimit] = useState<string>('10')

  const fetchTopLooks = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch(`/api/metrics/top-looks?limit=${limit}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch top looks')
      }

      setTopLooks(data.data.topLooks)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTopLooks()
  }, [limit])

  const formatPercentage = (rate: number): string => {
    return `${rate.toFixed(1)}%`
  }

  const getRateColor = (rate: number, type: 'like' | 'click'): string => {
    if (type === 'like') {
      if (rate >= 60) return 'bg-green-100 text-green-800'
      if (rate >= 40) return 'bg-yellow-100 text-yellow-800'
      return 'bg-red-100 text-red-800'
    } else {
      if (rate >= 30) return 'bg-green-100 text-green-800'
      if (rate >= 15) return 'bg-yellow-100 text-yellow-800'
      return 'bg-red-100 text-red-800'
    }
  }

  const truncateDescription = (description: string, maxLength: number = 50): string => {
    if (description.length <= maxLength) return description
    return description.substring(0, maxLength) + '...'
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Top Performing Looks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-32">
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
            <TrendingUp className="h-5 w-5" />
            Top Performing Looks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-red-600">
            <p>Error loading top looks: {error}</p>
            <Button onClick={fetchTopLooks} className="mt-4">
              Retry
            </Button>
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
              <TrendingUp className="h-5 w-5" />
              Top Performing Looks
            </CardTitle>
            <CardDescription>
              Looks with highest engagement and conversion rates
            </CardDescription>
          </div>
          
          <div className="flex gap-2">
            <Select value={limit} onValueChange={setLimit}>
              <SelectTrigger className="w-[100px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">Top 5</SelectItem>
                <SelectItem value="10">Top 10</SelectItem>
                <SelectItem value="25">Top 25</SelectItem>
                <SelectItem value="50">Top 50</SelectItem>
              </SelectContent>
            </Select>
            
            <Button onClick={fetchTopLooks} disabled={loading}>
              Refresh
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {topLooks.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            <Eye className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No looks data available yet</p>
            <p className="text-sm">Looks will appear here once users start engaging with content</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">Rank</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Heart className="h-4 w-4" />
                      Likes
                    </div>
                  </TableHead>
                  <TableHead className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <MousePointer className="h-4 w-4" />
                      Clicks
                    </div>
                  </TableHead>
                  <TableHead className="text-center">Like Rate</TableHead>
                  <TableHead className="text-center">CTR</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topLooks.map((look, index) => (
                  <TableRow key={look.lookId}>
                    <TableCell className="font-medium">
                      <div className="flex items-center justify-center">
                        <Badge variant={index < 3 ? 'default' : 'secondary'}>
                          #{index + 1}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-xs">
                        <p className="font-medium text-sm">
                          {truncateDescription(look.description)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          ID: {look.lookId.substring(0, 8)}...
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Heart className="h-4 w-4 text-red-500" />
                        <span className="font-medium">{look.totalLikes.toLocaleString()}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <MousePointer className="h-4 w-4 text-blue-500" />
                        <span className="font-medium">{look.totalClicks.toLocaleString()}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge 
                        variant="secondary" 
                        className={getRateColor(look.likeRate, 'like')}
                      >
                        {formatPercentage(look.likeRate)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge 
                        variant="secondary" 
                        className={getRateColor(look.clickThroughRate, 'click')}
                      >
                        {formatPercentage(look.clickThroughRate)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          // In a real app, this would navigate to look details
                          console.log('View look details:', look.lookId)
                        }}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}