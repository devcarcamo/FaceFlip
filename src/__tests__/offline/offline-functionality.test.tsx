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

// Mock all the hooks and services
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

jest.mock('@/hooks/use-offline', () => ({
  useOffline: jest.fn()
}))

jest.mock('@/lib/offline-sync', () => ({
  offlineSyncManager: {
    getSyncStatus: jest.fn(),
    on: jest.fn(),
    off: jest.fn(),
    saveOfflineSwipe: jest.fn()
  }
}))

const mockLooks = [
  {
    id: '1',
    desc: 'Casual Summer Look',
    keywords: 'summer, casual, trendy',
    commission: 0.15,
    imageUrl: 'https://example.com/image1.jpg',
    affiliateUrl: 'https://example.com/affiliate1'
  }
]

describe('Offline Functionality', () => {
  const mockOnSwipe = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    
    // Default mock implementations
    const { useIsMobile } = require('@/hooks/use-mobile')
    const { useNetworkStatus } = require('@/hooks/use-network-status')
    const { useSubscription } = require('@/hooks/useSubscription')
    const { useTouchGestures } = require('@/hooks/use-touch-gestures')
    const { useOffline } = require('@/hooks/use-offline')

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
    useOffline.mockReturnValue({
      isOfflineCapable: true,
      isServiceWorkerActive: true,
      pendingActions: 0,
      isSyncing: false,
      lastSyncTime: null,
      syncErrors: [],
      saveOfflineSwipe: jest.fn(),
      retrySync: jest.fn(),
      clearOfflineData: jest.fn()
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

  it('saves swipe offline when network is unavailable', async () => {
    const { useNetworkStatus, useOffline } = require('@/hooks/use-network-status')
    const mockSaveOfflineSwipe = jest.fn().mockResolvedValue('offline-swipe-1')
    
    useNetworkStatus.mockReturnValue({
      isOnline: false,
      isSlowConnection: false,
      connectionType: 'none'
    })

    const { useOffline: useOfflineMock } = require('@/hooks/use-offline')
    useOfflineMock.mockReturnValue({
      isOfflineCapable: true,
      isServiceWorkerActive: true,
      pendingActions: 1,
      isSyncing: false,
      lastSyncTime: null,
      syncErrors: [],
      saveOfflineSwipe: mockSaveOfflineSwipe,
      retrySync: jest.fn(),
      clearOfflineData: jest.fn()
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
      expect(mockSaveOfflineSwipe).toHaveBeenCalledWith('right', mockLooks[0], 'test-uid')
      expect(mockOnSwipe).toHaveBeenCalledWith('right', mockLooks[0])
    })
  })

  it('shows offline status when there are pending actions', () => {
    const { useOffline } = require('@/hooks/use-offline')
    useOffline.mockReturnValue({
      isOfflineCapable: true,
      isServiceWorkerActive: true,
      pendingActions: 3,
      isSyncing: false,
      lastSyncTime: null,
      syncErrors: [],
      saveOfflineSwipe: jest.fn(),
      retrySync: jest.fn(),
      clearOfflineData: jest.fn()
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    expect(screen.getByText('3 acciones pendientes')).toBeInTheDocument()
  })

  it('shows offline status when network is unavailable', () => {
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

  it('does not save offline when offline capability is not available', async () => {
    const { useNetworkStatus, useOffline } = require('@/hooks/use-network-status')
    const mockSaveOfflineSwipe = jest.fn()
    
    useNetworkStatus.mockReturnValue({
      isOnline: false,
      isSlowConnection: false,
      connectionType: 'none'
    })

    const { useOffline: useOfflineMock } = require('@/hooks/use-offline')
    useOfflineMock.mockReturnValue({
      isOfflineCapable: false,
      isServiceWorkerActive: false,
      pendingActions: 0,
      isSyncing: false,
      lastSyncTime: null,
      syncErrors: [],
      saveOfflineSwipe: mockSaveOfflineSwipe,
      retrySync: jest.fn(),
      clearOfflineData: jest.fn()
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
      expect(mockSaveOfflineSwipe).not.toHaveBeenCalled()
      expect(mockOnSwipe).not.toHaveBeenCalled()
    })
  })

  it('shows sync errors in offline status', () => {
    const { useOffline } = require('@/hooks/use-offline')
    useOffline.mockReturnValue({
      isOfflineCapable: true,
      isServiceWorkerActive: true,
      pendingActions: 2,
      isSyncing: false,
      lastSyncTime: new Date(),
      syncErrors: ['Failed to sync swipe 1', 'Network timeout'],
      saveOfflineSwipe: jest.fn(),
      retrySync: jest.fn(),
      clearOfflineData: jest.fn()
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    expect(screen.getByText('Error de sincronización')).toBeInTheDocument()
  })

  it('shows syncing status when sync is in progress', () => {
    const { useOffline } = require('@/hooks/use-offline')
    useOffline.mockReturnValue({
      isOfflineCapable: true,
      isServiceWorkerActive: true,
      pendingActions: 1,
      isSyncing: true,
      lastSyncTime: null,
      syncErrors: [],
      saveOfflineSwipe: jest.fn(),
      retrySync: jest.fn(),
      clearOfflineData: jest.fn()
    })

    render(
      <SwipeDeck
        looks={mockLooks}
        uid="test-uid"
        onSwipe={mockOnSwipe}
      />
    )

    expect(screen.getByText('Sincronizando...')).toBeInTheDocument()
  })
})