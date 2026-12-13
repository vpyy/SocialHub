import { forwardRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../utils/cn'

/**
 * Button dùng chung.
 *
 * variant:
 * - primary: gradient indigo → purple, chữ trắng
 * - secondary: glass trắng
 * - ghost: trong suốt, chỉ hover nền
 * - danger: đỏ glass
 *
 * size: sm | md | lg
 */
const Button = forwardRef(function Button(
  {
    className,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled,
    children,
    ...props
  },
  ref
) {
  const prefersReducedMotion = useReducedMotion()

  const variants = {
    primary: cn(
      'bg-gradient-to-r from-emerald-500 to-teal-500 text-white',
      'shadow-lg shadow-emerald-500/25',
      'hover:from-emerald-400 hover:to-teal-400'
    ),
    secondary: cn(
      'glass text-zinc-900 dark:text-zinc-100',
      'hover:bg-white/80 dark:hover:bg-white/10'
    ),
    ghost: cn(
      'bg-transparent text-zinc-700 dark:text-zinc-200',
      'hover:bg-white/50 dark:hover:bg-white/10'
    ),
    danger: cn(
      'bg-red-500/90 text-white hover:bg-red-500',
      'shadow-lg shadow-red-500/20'
    ),
  }

  const sizes = {
    sm: 'px-3 py-1.5 text-sm gap-1.5',
    md: 'px-4 py-2.5 text-sm gap-2',
    lg: 'px-6 py-3 text-base gap-2',
  }

  return (
    <motion.button
      ref={ref}
      whileHover={disabled || loading || prefersReducedMotion ? undefined : { scale: 1.02 }}
      whileTap={disabled || loading || prefersReducedMotion ? undefined : { scale: 0.97 }}
      className={cn(
        'inline-flex items-center justify-center font-semibold rounded-xl',
        'transition-colors outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60',
        'disabled:opacity-50 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden />
      )}
      {children}
    </motion.button>
  )
})

export default Button
