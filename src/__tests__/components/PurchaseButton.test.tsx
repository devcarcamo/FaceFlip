import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PurchaseButton } from '@/components/PurchaseButton'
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

// Mock fetch for API calls
global.fetch = jest.fn()

const mockLook = {
  id: 'look-1',
  imageUrl: 'https://example.com/image.jpg',
  affiliateUrl: 'https://partner.com/product',
  price: 49.99,
  brand: 'Test Brand',
  description: 'Test Product'
}

describe('PurchaseButton', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true })
    })
  })

  it('renders purchase button with price', () => {
    renderWithProviders(<PurchaseButton look={mockLook} />)
    
    expect(screen.getByText(/comprar/i)).toBeInTheDocument()
    expect(screen.getByText(/49\.99/)).toBeInTheDocument()
  })

  it('tracks affiliate click when clicked', async () => {
    // Mock window.open
    const mockOpen = jest.fn()
    Object.defineProperty(window, 'open', {
      value: mockOpen,
      writable: true
    })

    renderWithProviders(<PurchaseButton look={mockLook} />)
    
    fireEvent.click(screen.getByRole('button'))
    
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/affiliate/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lookId: 'look-1' })
      })
    })

    expect(mockOpen).toHaveBeenCalledWith(mockLook.affiliateUrl, '_blank')
  })

  it('shows loading state during click tracking', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({
        ok: true,
        json: () => Promise.resolve({ success: true })
      }), 100))
    )

    renderWithProviders(<PurchaseButton look={mockLook} />)
    
    fireEvent.click(screen.getByRole('button'))
    
    expect(screen.getByText(/procesando/i)).toBeInTheDocument()
  })

  it('handles click tracking error gracefully', async () => {
    ;(global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'))
    
    const mockOpen = jest.fn()
    Object.defineProperty(window, 'open', {
      value: mockOpen,
      writable: true
    })

    renderWithProviders(<PurchaseButton look={mockLook} />)
    
    fireEvent.click(screen.getByRole('button'))
    
    // Should still open the affiliate link even if tracking fails
    await waitFor(() => {
      expect(mockOpen).toHaveBeenCalledWith(mockLook.affiliateUrl, '_blank')
    })
  })

  it('shows discount code when available', () => {
    const lookWithDiscount = {
      ...mockLook,
      discountCode: 'SAVE20'
    }

    renderWithProviders(<PurchaseButton look={lookWithDiscount} />)
    
    expect(screen.getByText(/código.*save20/i)).toBeInTheDocument()
  })

  it('displays brand name', () => {
    renderWithProviders(<PurchaseButton look={mockLook} />)
    
    expect(screen.getByText('Test Brand')).toBeInTheDocument()
  })
})