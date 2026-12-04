import { forwardRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../utils/cn'

/**
 * Card kính dùng chung.
 * - Vào trang: fade + translateY 8px, 200-300ms
 * - Hover: nâng nhẹ + tăng shadow (chỉ khi hoverable)
 *
 * Props: hoverable (default true), className, children, ...divProps
 */
const GlassCard = forwardRef(function GlassCard(
  { className, children, hoverable = true, ...props },
  ref
) {
  const prefersReducedMotion = useReducedMotion()

  return (
    <motion.div
      ref={ref}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      whileHover={hoverable && !prefersReducedMotion ? { y: -2, boxShadow: '0 20px 35px -12px rgba(0,0,0,0.15)' } : undefined}
      className={cn('glass p-5', hoverable && 'transition-shadow', className)}
      {...props}
    >
      {children}
    </motion.div>
  )
})

export default GlassCard
