import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Gộp class Tailwind an toàn: clsx + tailwind-merge
 * Dùng cho mọi component dùng chung.
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
