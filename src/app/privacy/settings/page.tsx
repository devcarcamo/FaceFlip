'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import PrivacySettings from '@/components/PrivacySettings'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'

export default function PrivacySettingsPage() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    // TODO: Get user ID from authentication context
    // For now, we'll use a placeholder or get from URL params
    const urlParams = new URLSearchParams(window.location.search)
    const userIdParam = urlParams.get('userId')
    
    if (userIdParam) {
      setUserId(userIdParam)
    } else {
      // TODO: Redirect to login if no user ID available
      console.warn('No user ID available for privacy settings')
    }
  }, [])

  const handleDataDeleted = () => {
    // Redirect to home page after data deletion
    router.push('/')
  }

  if (!userId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-rose-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-6">Please log in to access your privacy settings.</p>
          <Button onClick={() => router.push('/')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Go Home
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-pink-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Button 
            variant="ghost" 
            onClick={() => router.back()}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Privacy Settings</h1>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Manage your personal data and privacy preferences. You have full control over your information 
              in compliance with GDPR regulations.
            </p>
          </div>
        </div>

        {/* Privacy Settings Component */}
        <div className="max-w-4xl mx-auto">
          <PrivacySettings 
            userId={userId} 
            onDataDeleted={handleDataDeleted}
          />
        </div>

        {/* Footer */}
        <div className="mt-12 text-center text-sm text-gray-500">
          <p>
            For questions about your privacy rights, contact us at{' '}
            <a href="mailto:privacy@faceflip.app" className="text-blue-600 hover:underline">
              privacy@faceflip.app
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}