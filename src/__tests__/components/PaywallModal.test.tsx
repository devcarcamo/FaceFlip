import { render, screen, fireEvent } from '@testing-library/react'
import PaywallModal from '@/components/PaywallModal'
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

const defaultProps = {
  isOpen: true,
  onClose: jest.fn(),
  dailySwipes: 20,
  maxDailySwipes: 20,
  resetsAt: new Date(Date.now() + 60 * 60 * 1000) // 1 hour from now
}

describe('PaywallModal', () => {
  it('renders paywall content when open', () => {
    renderWithProviders(<PaywallModal {...defaultProps} />)
    
    expect(screen.getByText(/límite diario alcanzado/i)).toBeInTheDocument()
    expect(screen.getByText((content, element) => {
      return element?.textContent === '20 / 20'
    })).toBeInTheDocument()
    expect(screen.getByText('swipes utilizados hoy')).toBeInTheDocument()
  })

  it('shows Pro benefits', () => {
    renderWithProviders(<PaywallModal {...defaultProps} />)
    
    expect(screen.getByText(/swipes ilimitados/i)).toBeInTheDocument()
    expect(screen.getByText(/sin anuncios/i)).toBeInTheDocument()
    expect(screen.getByText(/acceso anticipado/i)).toBeInTheDocument()
  })

  it('displays upgrade button', () => {
    renderWithProviders(<PaywallModal {...defaultProps} />)
    
    expect(screen.getByRole('button', { name: /actualizar a pro/i })).toBeInTheDocument()
  })

  it('shows time until reset', () => {
    renderWithProviders(<PaywallModal {...defaultProps} />)
    
    expect(screen.getByText(/se reinicia en/i)).toBeInTheDocument()
  })

  it('calls onClose when close button is clicked', () => {
    const onClose = jest.fn()
    renderWithProviders(<PaywallModal {...defaultProps} onClose={onClose} />)
    
    fireEvent.click(screen.getByRole('button', { name: /continuar mañana/i }))
    
    expect(onClose).toHaveBeenCalled()
  })

  it('does not render when closed', () => {
    renderWithProviders(<PaywallModal {...defaultProps} isOpen={false} />)
    
    expect(screen.queryByText(/límite diario alcanzado/i)).not.toBeInTheDocument()
  })
})