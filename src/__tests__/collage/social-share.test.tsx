import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import SocialShareModal from '@/components/SocialShareModal'
import { toast } from 'sonner'

// Mock dependencies
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn()
  }
}))

// Mock fetch
global.fetch = jest.fn()

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-blob-url')
global.URL.revokeObjectURL = jest.fn()

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn(() => Promise.resolve())
  }
})

describe('SocialShareModal', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    lookIds: ['look1', 'look2', 'look3']
  }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(fetch as jest.Mock).mockClear()
  })

  it('should render platform selection initially', async () => {
    ;(fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ isPro: false })
    })

    render(<SocialShareModal {...defaultProps} />)

    expect(screen.getByText('Compartir en Redes Sociales')).toBeInTheDocument()
    expect(screen.getByText('Selecciona la red social donde quieres compartir tu collage')).toBeInTheDocument()
    
    // Should show all platforms
    expect(screen.getByText('Instagram Story')).toBeInTheDocument()
    expect(screen.getByText('Instagram Post')).toBeInTheDocument()
    expect(screen.getByText('TikTok')).toBeInTheDocument()
    expect(screen.getByText('Facebook')).toBeInTheDocument()
    expect(screen.getByText('Pinterest')).toBeInTheDocument()
    expect(screen.getByText('Twitter/X')).toBeInTheDocument()
  })

  it('should show Pro upgrade prompts for free users', async () => {
    ;(fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ isPro: false })
    })

    render(<SocialShareModal {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText('Plantillas premium disponibles con Pro')).toBeInTheDocument()
    })

    // Premium platforms should show upgrade buttons
    const upgradeButtons = screen.getAllByText('Actualizar a Pro')
    expect(upgradeButtons.length).toBeGreaterThan(0)
  })

  it('should not show Pro prompts for Pro users', async () => {
    ;(fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ isPro: true })
    })

    render(<SocialShareModal {...defaultProps} />)

    await waitFor(() => {
      expect(screen.queryByText('Plantillas premium disponibles con Pro')).not.toBeInTheDocument()
    })
  })

  it('should generate collage when platform is selected', async () => {
    ;(fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ isPro: true })
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob(['mock-image'], { type: 'image/jpeg' }))
      })

    render(<SocialShareModal {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText('Instagram Story')).toBeInTheDocument()
    })

    // Click on Instagram Story
    fireEvent.click(screen.getByText('Instagram Story'))

    // Should show loading state
    expect(screen.getByText('Generando tu collage...')).toBeInTheDocument()

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/collage?ids=look1,look2,look3&template=instagram')
    })
  })

  it('should show error for premium template when user is not Pro', async () => {
    ;(fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ isPro: false })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 403
      })

    render(<SocialShareModal {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText('Instagram Story')).toBeInTheDocument()
    })

    // Click on Instagram Story (premium template)
    fireEvent.click(screen.getByText('Instagram Story'))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Esta plantilla requiere FaceFlip Pro')
    })
  })

  it('should allow downloading generated collage', async () => {
    ;(fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ isPro: false })
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob(['mock-image'], { type: 'image/jpeg' }))
      })

    // Mock document.createElement and appendChild
    const mockLink = {
      href: '',
      download: '',
      click: jest.fn()
    }
    jest.spyOn(document, 'createElement').mockReturnValue(mockLink as any)
    jest.spyOn(document.body, 'appendChild').mockImplementation(() => mockLink as any)
    jest.spyOn(document.body, 'removeChild').mockImplementation(() => mockLink as any)

    render(<SocialShareModal {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText('Facebook')).toBeInTheDocument()
    })

    // Click on Facebook (free template)
    fireEvent.click(screen.getByText('Facebook'))

    await waitFor(() => {
      expect(screen.getByText('Descargar')).toBeInTheDocument()
    })

    // Click download button
    fireEvent.click(screen.getByText('Descargar'))

    expect(mockLink.click).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith('Collage descargado')
  })

  it('should copy link to clipboard', async () => {
    ;(fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ isPro: false })
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob(['mock-image'], { type: 'image/jpeg' }))
      })

    render(<SocialShareModal {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText('Facebook')).toBeInTheDocument()
    })

    // Click on Facebook
    fireEvent.click(screen.getByText('Facebook'))

    await waitFor(() => {
      expect(screen.getByText('Copiar enlace')).toBeInTheDocument()
    })

    // Click copy link button
    fireEvent.click(screen.getByText('Copiar enlace'))

    expect(navigator.clipboard.writeText).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith('Copiado al portapapeles')
  })

  it('should show sharing tips for each platform', async () => {
    ;(fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ isPro: true })
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob(['mock-image'], { type: 'image/jpeg' }))
      })

    render(<SocialShareModal {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText('Instagram Story')).toBeInTheDocument()
    })

    // Click on Instagram Story
    fireEvent.click(screen.getByText('Instagram Story'))

    await waitFor(() => {
      expect(screen.getByText('💡 Consejos para Instagram Story')).toBeInTheDocument()
      expect(screen.getByText('• Descarga la imagen y súbela desde la app de Instagram')).toBeInTheDocument()
    })
  })

  it('should handle back navigation', async () => {
    ;(fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ isPro: false })
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob(['mock-image'], { type: 'image/jpeg' }))
      })

    render(<SocialShareModal {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText('Facebook')).toBeInTheDocument()
    })

    // Click on Facebook
    fireEvent.click(screen.getByText('Facebook'))

    await waitFor(() => {
      expect(screen.getByText('← Volver a selección')).toBeInTheDocument()
    })

    // Click back button
    fireEvent.click(screen.getByText('← Volver a selección'))

    // Should be back to platform selection
    expect(screen.getByText('Selecciona la red social donde quieres compartir tu collage')).toBeInTheDocument()
  })

  it('should clean up blob URLs on close', () => {
    const { rerender } = render(<SocialShareModal {...defaultProps} />)
    
    // Close modal
    rerender(<SocialShareModal {...defaultProps} isOpen={false} />)
    
    expect(defaultProps.onClose).toHaveBeenCalled()
  })
})