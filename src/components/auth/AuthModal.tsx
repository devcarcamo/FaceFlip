'use client'

import { useState } from 'react'
import { LoginModal } from './LoginModal'
import { RegisterModal } from './RegisterModal'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
  initialMode?: 'login' | 'register'
  sessionId?: string // For migrating anonymous sessions
}

export function AuthModal({ isOpen, onClose, initialMode = 'login', sessionId }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode)

  const handleClose = () => {
    setMode('login') // Reset to login mode when closing
    onClose()
  }

  if (mode === 'login') {
    return (
      <LoginModal
        isOpen={isOpen}
        onClose={handleClose}
        onSwitchToRegister={() => setMode('register')}
      />
    )
  }

  return (
    <RegisterModal
      isOpen={isOpen}
      onClose={handleClose}
      onSwitchToLogin={() => setMode('login')}
      sessionId={sessionId}
    />
  )
}