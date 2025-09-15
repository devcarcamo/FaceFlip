import { cn } from '@/lib/utils'

interface LoadingIndicatorProps {
  size?: 'sm' | 'md' | 'lg'
  variant?: 'spinner' | 'dots' | 'pulse'
  className?: string
  message?: string
}

export function LoadingIndicator({ 
  size = 'md', 
  variant = 'spinner', 
  className,
  message 
}: LoadingIndicatorProps) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8'
  }

  const renderSpinner = () => (
    <div 
      className={cn(
        'border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin',
        sizeClasses[size],
        className
      )}
    />
  )

  const renderDots = () => (
    <div className={cn('flex space-x-1', className)}>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={cn(
            'bg-blue-600 rounded-full animate-pulse',
            size === 'sm' ? 'w-1 h-1' : size === 'md' ? 'w-2 h-2' : 'w-3 h-3'
          )}
          style={{
            animationDelay: `${i * 0.2}s`,
            animationDuration: '1s'
          }}
        />
      ))}
    </div>
  )

  const renderPulse = () => (
    <div 
      className={cn(
        'bg-blue-600 rounded-full animate-pulse',
        sizeClasses[size],
        className
      )}
    />
  )

  const renderIndicator = () => {
    switch (variant) {
      case 'dots':
        return renderDots()
      case 'pulse':
        return renderPulse()
      default:
        return renderSpinner()
    }
  }

  return (
    <div className="flex flex-col items-center justify-center space-y-2">
      {renderIndicator()}
      {message && (
        <p className="text-sm text-gray-600 text-center animate-pulse">
          {message}
        </p>
      )}
    </div>
  )
}