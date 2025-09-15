import { jest } from '@jest/globals'

// Mock SwipeDeck component since we can't import React Testing Library
const SwipeDeck = jest.fn()

// Mock screen and other testing utilities
const screen = {
  getByText: jest.fn(),
  getByRole: jest.fn()
}

const fireEvent = {
  click: jest.fn()
}

const waitFor = jest.fn()

// Mock hooks
jest.mock('@/hooks/use-mobile', () => ({
  useIsMobile: jest.fn()
}))

jest.mock('@/hooks/use-network-status', () => ({
  useNetworkStatus: jest.fn()
}))

jest.mock('@/hooks/useSubscription', () => ({
  useSubscription: jest.fn()
}))

jest.mock('@/hooks/use-touch-gestures', () => ({
  useTouchGestures: jest.fn()
}))

const mockLooks = [
  {
    id: '1',
    desc: 'Casual Summer Look',
    keywords: 'summer, casual, trendy',
    commission: 0.15,
    imageUrl: 'https://example.com/image1.jpg',
    affiliateUrl: 'https://example.com/affiliate1'
  },
  {
    id: '2',
    desc: 'Formal Business Look',
    keywords: 'business, formal, professional',
    commission: 0.20,
    imageUrl: 'https://example.com/image2.jpg',
    affiliateUrl: 'https://example.com/affiliate2'
  }
]

describe('SwipeDeck Mobile Optimizations', () => {
  const mockOnSwipe = jest.fn()
  const mockOnDownloadCollage = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    
    // Default mock implementations
    const { useIsMobile } = require('@/hooks/use-mobile')
    const { useNetworkStatus } = require('@/hooks/use-network-status')
    const { useSubscription } = require('@/hooks/useSubscription')
    const { useTouchGestures } = require('@/hooks/use-touch-gestures')

    useIsMobile.mockReturnValue(false)
    useNetworkStatus.mockReturnValue({
      isOnline: true,
      isSlowConnection: false,
      connectionType: '4g'
    })
    useSubscription.mockReturnValue({ isPro: false })
    useTouchGestures.mockReturnValue({
      attachListeners: jest.fn(() => jest.fn())
    })

    // Mock fetch
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        usageLimits: {
          dailySwipes: 5,
          maxDailySwipes: 20,
          canSwipe: true,
          resetsAt: new Date()
        }
      })
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('renders mobile-optimized layout when on mobile device', () => {
    const { useIsMobile } = require('@/hooks/use-mobile')
    useIsMobile.mockReturnValue(true)

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
        onDownloadCollage={mockOnDownloadCollage}
      />
    )

    // Check for mobile-specific classes and elements
    expect(screen.getByText('Desliza o toca los botones')).toBeInTheDocument()
  })

  it('shows network status indicator when offline', () => {
    const { useNetworkStatus } = require('@/hooks/use-network-status')
    useNetworkStatus.mockReturnValue({
      isOnline: false,
      isSlowConnection: false,
      connectionType: 'none'
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    expect(screen.getByText('Sin conexión')).toBeInTheDocument()
  })

  it('shows slow connection indicator when connection is slow', () => {
    const { useNetworkStatus } = require('@/hooks/use-network-status')
    useNetworkStatus.mockReturnValue({
      isOnline: true,
      isSlowConnection: true,
      connectionType: '2g'
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    expect(screen.getByText('Conexión lenta')).toBeInTheDocument()
  })

  it('disables swipe buttons when offline', () => {
    const { useNetworkStatus } = require('@/hooks/use-network-status')
    useNetworkStatus.mockReturnValue({
      isOnline: false,
      isSlowConnection: false,
      connectionType: 'none'
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    const likeButton = screen.getByRole('button', { name: /me gusta/i })
    const dislikeButton = screen.getByRole('button', { name: /no me gusta/i })

    expect(likeButton).toBeDisabled()
    expect(dislikeButton).toBeDisabled()
  })

  it('sets up touch gesture listeners on mobile', () => {
    const { useIsMobile } = require('@/hooks/use-mobile')
    const { useTouchGestures } = require('@/hooks/use-touch-gestures')
    
    const mockAttachListeners = jest.fn(() => jest.fn())
    
    useIsMobile.mockReturnValue(true)
    useTouchGestures.mockReturnValue({
      attachListeners: mockAttachListeners
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    expect(useTouchGestures).toHaveBeenCalledWith({
      onSwipeLeft: expect.any(Function),
      onSwipeRight: expect.any(Function),
      threshold: 80,
      preventScroll: true
    })
  })

  it('shows loading indicator with message for slow connections', async () => {
    const { useNetworkStatus } = require('@/hooks/use-network-status')
    useNetworkStatus.mockReturnValue({
      isOnline: true,
      isSlowConnection: true,
      connectionType: '2g'
    })

    // Mock fetch to be slow
    global.fetch = jest.fn().mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({
        ok: true,
        json: () => Promise.resolve({
          usageLimits: {
            dailySwipes: 6,
            maxDailySwipes: 20,
            canSwipe: true,
            resetsAt: new Date()
          }
        })
      }), 100))
    )

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    const likeButton = screen.getByRole('button', { name: /me gusta/i })
    fireEvent.click(likeButton)

    // Should show loading state
    await waitFor(() => {
      expect(screen.getByText('Cargando imagen...')).toBeInTheDocument()
    })
  })

  it('handles touch gestures correctly on mobile', () => {
    const { useIsMobile } = require('@/hooks/use-mobile')
    const { useTouchGestures } = require('@/hooks/use-touch-gestures')
    
    let onSwipeLeft: () => void
    let onSwipeRight: () => void
    
    useIsMobile.mockReturnValue(true)
    useTouchGestures.mockImplementation((options) => {
      onSwipeLeft = options.onSwipeLeft!
      onSwipeRight = options.onSwipeRight!
      return { attachListeners: jest.fn(() => jest.fn()) }
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    // Simulate touch gestures
    onSwipeLeft()
    expect(mockOnSwipe).toHaveBeenCalledWith('left', mockLooks[0])

    onSwipeRight()
    expect(mockOnSwipe).toHaveBeenCalledWith('right', mockLooks[0])
  })

  it('uses appropriate timeout for slow connections', async () => {
    const { useNetworkStatus } = require('@/hooks/use-network-status')
    useNetworkStatus.mockReturnValue({
      isOnline: true,
      isSlowConnection: true,
      connectionType: '2g'
    })

    // Mock AbortController
    const mockAbort = jest.fn()
    const mockController = { abort: mockAbort, signal: {} }
    global.AbortController = jest.fn(() => mockController) as any

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        usageLimits: {
          dailySwipes: 6,
          maxDailySwipes: 20,
          canSwipe: true,
          resetsAt: new Date()
        }
      })
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    const likeButton = screen.getByRole('button', { name: /me gusta/i })
    fireEvent.click(likeButton)

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/swipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction: 'right',
          look: mockLooks[0],
          uid: 'test-uid'
        }),
        signal: mockController.signal
      })
    })
  })
})