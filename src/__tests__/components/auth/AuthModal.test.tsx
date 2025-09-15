import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { AuthModal } from '@/components/auth/AuthModal'
import { AuthProvider } from '@/contexts/AuthContext'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockAuth = {
  user: null,
  isLoading: false,
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
  migrateAnonymousSession: jest.fn()
}

jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuth,
  AuthProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false }
  }
})

const renderWithProviders = (component: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {component}
      </AuthProvider>
    </QueryClientProvider>
  )
}

describe('AuthModal', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders login form by default', () => {
    renderWithProviders(<AuthModal isOpen={true} onClose={jest.fn()} />)
    
    expect(screen.getByText('Iniciar Sesión')).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/contraseña/i)).toBeInTheDocument()
  })

  it('switches to register form when clicking register link', () => {
    renderWithProviders(<AuthModal isOpen={true} onClose={jest.fn()} />)
    
    fireEvent.click(screen.getByText(/crear cuenta/i))
    
    expect(screen.getByText('Crear Cuenta')).toBeInTheDocument()
    expect(screen.getByLabelText(/nombre/i)).toBeInTheDocument()
  })

  it('calls login function with correct credentials', async () => {
    renderWithProviders(<AuthModal isOpen={true} onClose={jest.fn()} />)
    
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'test@example.com' }
    })
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'password123' }
    })
    
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }))
    
    await waitFor(() => {
      expect(mockAuth.login).toHaveBeenCalledWith('test@example.com', 'password123')
    })
  })

  it('calls register function with correct data', async () => {
    renderWithProviders(<AuthModal isOpen={true} onClose={jest.fn()} />)
    
    // Switch to register form
    fireEvent.click(screen.getByText(/crear cuenta/i))
    
    fireEvent.change(screen.getByLabelText(/nombre/i), {
      target: { value: 'Test User' }
    })
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'test@example.com' }
    })
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'password123' }
    })
    
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }))
    
    await waitFor(() => {
      expect(mockAuth.register).toHaveBeenCalledWith('test@example.com', 'password123', 'Test User')
    })
  })

  it('shows validation errors for invalid inputs', async () => {
    renderWithProviders(<AuthModal isOpen={true} onClose={jest.fn()} />)
    
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }))
    
    await waitFor(() => {
      expect(screen.getByText(/email es requerido/i)).toBeInTheDocument()
      expect(screen.getByText(/contraseña es requerida/i)).toBeInTheDocument()
    })
  })

  it('closes modal when close button is clicked', () => {
    const onClose = jest.fn()
    renderWithProviders(<AuthModal isOpen={true} onClose={onClose} />)
    
    fireEvent.click(screen.getByRole('button', { name: /cerrar/i }))
    
    expect(onClose).toHaveBeenCalled()
  })
})