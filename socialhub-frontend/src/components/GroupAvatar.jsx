import { Users } from 'lucide-react'

/**
 * F1: GroupAvatar component
 * Displays group avatar with:
 * - groupAvatarUrl if available
 * - Fallback: initials of up to 4 members (letter avatar)
 */
export function GroupAvatar({ conversation, size = 'md' }) {
  if (!conversation || !conversation.isGroup) {
    return null
  }

  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base'
  }

  // If group has avatar URL, display it
  if (conversation.groupAvatarUrl) {
    return (
      <img
        src={conversation.groupAvatarUrl}
        alt={conversation.groupName || 'Group'}
        className={`${sizeClasses[size]} rounded-full object-cover`}
      />
    )
  }

  // F1: Generate initials from first 4 members
  const initials = (conversation.participants || [])
    .slice(0, 4)
    .map(p => (p.displayName || p.username || '?')[0]?.toUpperCase())
    .join('')

  // If we have initials, display them in a letter avatar
  if (initials) {
    return (
      <div className={`${sizeClasses[size]} rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center font-bold text-white shrink-0`}>
        {initials}
      </div>
    )
  }

  // Fallback: Users icon
  return (
    <div className={`${sizeClasses[size]} rounded-full bg-gradient-to-br from-gray-300 to-gray-400 dark:from-gray-600 dark:to-gray-700 flex items-center justify-center shrink-0`}>
      <Users size={size === 'sm' ? 14 : size === 'lg' ? 20 : 16} className="text-white" />
    </div>
  )
}

export default GroupAvatar
