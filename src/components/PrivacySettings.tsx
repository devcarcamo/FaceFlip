'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { 
  Download, 
  Trash2, 
  Shield, 
  Clock, 
  Database, 
  AlertTriangle,
  CheckCircle,
  Loader2
} from 'lucide-react'

interface PrivacyInfo {
  dataRetentionDays: number
  totalSessions: number
  totalLikes: number
  totalClicks: number
  oldestData?: string
  canRequestDeletion: boolean
}

interface PrivacySettingsProps {
  userId: string
  onDataDeleted?: () => void
}

export default function PrivacySettings({ userId, onDataDeleted }: PrivacySettingsProps) {
  const [privacyInfo, setPrivacyInfo] = useState<PrivacyInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    loadPrivacyInfo()
  }, [userId])

  const loadPrivacyInfo = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch(`/api/privacy/export?userId=${userId}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load privacy information')
      }

      setPrivacyInfo(data.privacyInfo)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load privacy information')
    } finally {
      setLoading(false)
    }
  }

  const handleExportData = async () => {
    try {
      setExporting(true)
      setError(null)

      const response = await fetch('/api/privacy/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ userId })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to export data')
      }

      // Download the exported data
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `faceflip-data-export-${userId}-${new Date().toISOString().split('T')[0]}.json`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      setSuccess('Your data has been exported and downloaded successfully')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export data')
    } finally {
      setExporting(false)
    }
  }  
const handleDeleteData = async () => {
    try {
      setDeleting(true)
      setError(null)

      const response = await fetch('/api/privacy/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          userId,
          confirmDeletion: true
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete data')
      }

      setSuccess('Your data has been permanently deleted')
      setShowDeleteConfirm(false)
      
      // Call callback if provided
      if (onDataDeleted) {
        onDataDeleted()
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete data')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          Loading privacy settings...
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      {/* Data Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Your Data Overview
          </CardTitle>
          <CardDescription>
            Summary of your personal data stored in FaceFlip
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {privacyInfo && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{privacyInfo.totalSessions}</div>
                <div className="text-sm text-gray-600">Sessions</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{privacyInfo.totalLikes}</div>
                <div className="text-sm text-gray-600">Likes</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">{privacyInfo.totalClicks}</div>
                <div className="text-sm text-gray-600">Clicks</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">{privacyInfo.dataRetentionDays}</div>
                <div className="text-sm text-gray-600">Days Retention</div>
              </div>
            </div>
          )}

          {privacyInfo?.oldestData && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Clock className="h-4 w-4" />
              Oldest data: {new Date(privacyInfo.oldestData).toLocaleDateString()}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Data Export */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Export Your Data
          </CardTitle>
          <CardDescription>
            Download a complete copy of your personal data (GDPR compliance)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-green-600" />
              <span className="text-sm">Your data will be exported in JSON format</span>
            </div>
            <Button 
              onClick={handleExportData}
              disabled={exporting}
              className="w-full sm:w-auto"
            >
              {exporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Export My Data
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Data Deletion */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-red-600" />
            Delete Your Data
          </CardTitle>
          <CardDescription>
            Permanently delete all your personal data (Right to be forgotten)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>Warning:</strong> This action cannot be undone. All your data including sessions, 
                likes, and preferences will be permanently deleted.
              </AlertDescription>
            </Alert>

            {!showDeleteConfirm ? (
              <Button 
                variant="destructive" 
                onClick={() => setShowDeleteConfirm(true)}
                className="w-full sm:w-auto"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Request Data Deletion
              </Button>
            ) : (
              <div className="space-y-4 p-4 border border-red-200 rounded-lg bg-red-50">
                <div className="text-sm font-medium text-red-800">
                  Are you absolutely sure you want to delete all your data?
                </div>
                <div className="text-sm text-red-700">
                  This will permanently delete:
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>All your sessions and uploaded images</li>
                    <li>Your likes and preferences</li>
                    <li>Your click history and analytics</li>
                    <li>Your account information</li>
                  </ul>
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="destructive" 
                    onClick={handleDeleteData}
                    disabled={deleting}
                    size="sm"
                  >
                    {deleting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Deleting...
                      </>
                    ) : (
                      'Yes, Delete Everything'
                    )}
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => setShowDeleteConfirm(false)}
                    disabled={deleting}
                    size="sm"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* GDPR Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Your Privacy Rights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-2">
              <Badge variant="secondary" className="mt-0.5">GDPR</Badge>
              <div>
                <div className="font-medium">Automatic Data Deletion</div>
                <div className="text-gray-600">
                  Your images and session data are automatically deleted after 24 hours
                </div>
              </div>
            </div>
            <Separator />
            <div className="flex items-start gap-2">
              <Badge variant="secondary" className="mt-0.5">Right</Badge>
              <div>
                <div className="font-medium">Data Portability</div>
                <div className="text-gray-600">
                  You can export your data at any time in a machine-readable format
                </div>
              </div>
            </div>
            <Separator />
            <div className="flex items-start gap-2">
              <Badge variant="secondary" className="mt-0.5">Right</Badge>
              <div>
                <div className="font-medium">Right to be Forgotten</div>
                <div className="text-gray-600">
                  You can request immediate deletion of all your personal data
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}