import { render, screen } from '@testing-library/react'
import { SubscriptionStatus } from '@/components/SubscriptionStatus'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false }
  }
})

const renderWithProviders = (component: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>
      {component}
    </QueryClientProvider>
  )
}

// Mock the subscription hook
jest.mock('@/lib/subscription', () => ({
  useSubscriptionStatus: jest.fn()
}))

const mockUseSubscriptionStatus = require('@/lib/subscription').useSubscriptionStatus

describe('SubscriptionStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows Pro status for active subscription', () => {
    mockUseSubscriptionStatus.mockReturnValue({
      data: {
        isPro: true,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
        cancelAtPeriodEnd: false
      },
      isLoading: false
    })

    renderWithProviders(<SubscriptionStatus />)
    
    expect(screen.getByText(/pro activo/i)).toBeInTheDocument()
    expect(screen.getByText(/renovación automática/i)).toBeInTheDocument()
  })

  it('shows cancellation notice for cancelled subscription', () => {
    mockUseSubscriptionStatus.mockReturnValue({
      data: {
        isPro: true,
        expiresAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days from now
        cancelAtPeriodEnd: true
      },
      isLoading: false
    })

    renderWithProviders(<SubscriptionStatus />)
    
    expect(screen.getByText(/pro activo/i)).toBeInTheDocument()
    expect(screen.getByText(/se cancelará/i)).toBeInTheDocument()
  })

  it('shows free status for non-Pro users', () => {
    mockUseSubscriptionStatus.mockReturnValue({
      data: {
        isPro: false,
        expiresAt: null,
        cancelAtPeriodEnd: false
      },
      isLoading: false
    })

    renderWithProviders(<SubscriptionStatus />)
    
    expect(screen.getByText(/plan gratuito/i)).toBeInTheDocument()
    expect(screen.getByText(/actualizar a pro/i)).toBeInTheDocument()
  })

  it('shows loading state', () => {
    mockUseSubscriptionStatus.mockReturnValue({
      data: null,
      isLoading: true
    })

    renderWithProviders(<SubscriptionStatus />)
    
    expect(screen.getByText(/cargando/i)).toBeInTheDocument()
  })

  it('shows expiration warning for soon-to-expire subscription', () => {
    mockUseSubscriptionStatus.mockReturnValue({
      data: {
        isPro: true,
        expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 days from now
        cancelAtPeriodEnd: true
      },
      isLoading: false
    })

    renderWithProviders(<SubscriptionStatus />)
    
    expect(screen.getByText(/expira pronto/i)).toBeInTheDocument()
  })
})