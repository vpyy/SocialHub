import { useEffect, useState } from 'react'
import { Image } from 'lucide-react'
import { cn } from '../../utils/cn'

export default function ImageWithFallback({
  src,
  alt = '',
  className,
  onError,
  ...props
}) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex items-center justify-center bg-gradient-to-br from-indigo-200 via-purple-200 to-pink-200 dark:from-indigo-950 dark:via-purple-950 dark:to-slate-900',
          className
        )}
      >
        <Image size={28} strokeWidth={1.75} className="text-indigo-500/70 dark:text-indigo-300/70" />
      </div>
    )
  }

  return (
    <img
      {...props}
      src={src}
      alt={alt}
      className={cn('object-cover', className)}
      onError={(event) => {
        setFailed(true)
        onError?.(event)
      }}
    />
  )
}
