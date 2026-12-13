import { cn } from '../../utils/cn'
import { useState } from 'react'

/**
 * Avatar dùng chung — tròn, viền glass.
 * size: xs (24) | sm (32) | md (40) | lg (48) | xl (64) | 2xl (96)
 */
const SIZES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg',
  '2xl': 'w-24 h-24 text-2xl',
}

export default function Avatar({
  src,
  alt = '',
  name = '',
  size = 'md',
  className,
  online = false,
  ...props
}) {
  const [failedSrc, setFailedSrc] = useState(null)
  const initials = (name || alt || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  const failed = Boolean(src) && failedSrc === src

  return (
    <div className="relative flex-shrink-0" title={name || alt} {...props}>
      <div
        className={cn(
          'relative rounded-full overflow-hidden',
          'border border-white/50 dark:border-white/10',
          'bg-gradient-to-br from-emerald-400 to-teal-400',
          'flex items-center justify-center',
          'text-white font-semibold select-none',
          SIZES[size],
          className
        )}
      >
        {src && !failed ? (
          <img
            src={src}
            alt={alt || name}
            className="w-full h-full object-cover"
            onError={() => setFailedSrc(src)}
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {online && size !== 'xs' && (
        <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white" />
      )}
    </div>
  )
}
