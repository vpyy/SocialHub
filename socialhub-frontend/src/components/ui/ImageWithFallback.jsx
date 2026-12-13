import { useState } from 'react'
import { Image } from 'lucide-react'
import { cn } from '../../utils/cn'

export default function ImageWithFallback({
  src,
  alt = '',
  className,
  imageClassName,
  iconSize = 32,
  ...props
}) {
  const [failedSrc, setFailedSrc] = useState(null)
  const failed = Boolean(src) && failedSrc === src

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-gradient-to-br from-emerald-100 via-teal-50 to-teal-100',
        'dark:from-emerald-950/60 dark:via-teal-950/40 dark:to-teal-950/40',
        className
      )}
      {...props}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          className={cn('w-full h-full object-cover', imageClassName)}
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-emerald-400/70 dark:text-emerald-300/60">
          <Image size={iconSize} aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
