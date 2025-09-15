'use client'

import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { AuthModal } from './AuthModal'
import { UserMenu } from './UserMenu'
import { LogIn, UserPlus } from 'lucide-react'

interface AuthButtonProps {
  sessionId?: string // For migrating anonymous sessions
  showRegisterFirst?: boolean
}

export function AuthButton({ sessionId, showRegisterFirst = false }: AuthButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'login' | 'register'>('login')
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex items-center space-x-2">
        <div className="h-8 w-16 bg-gray-200 animate-pulse rounded"></div>
        <div className="h-8 w-16 bg-gray-200 animate-pulse rounded"></div>
      </div>
    )
  }

  if (isAuthenticated) {
    return <UserMenu />
  }

  const openLoginModal = () => {
    setModalMode('login')
    setIsModalOpen(true)
  }

  const openRegisterModal = () => {
    setModalMode('register')
    setIsModalOpen(true)
  }

  return (
    <>
      <div className="flex items-center space-x-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={openLoginModal}
          className="text-sm"
        >
          <LogIn className="mr-2 h-4 w-4" />
          Iniciar Sesión
        </Button>
        <Button
          size="sm"
          onClick={openRegisterModal}
          className="text-sm bg-rose-500 hover:bg-rose-600"
        >
          <UserPlus className="mr-2 h-4 w-4" />
          Registrarse
        </Button>
      </div>

      <AuthModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialMode={showRegisterFirst ? 'register' : modalMode}
        sessionId={sessionId}
      />
    </>
  )
}