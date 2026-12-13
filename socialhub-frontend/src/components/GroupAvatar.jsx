import Avatar from './ui/Avatar'

/**
 * F1: GroupAvatar component
 * Displays group avatar with:
 * - groupAvatarUrl if available
 * - Fallback: initials from group members or the group name
 */
export function GroupAvatar({ conversation, size = 'md' }) {
  if (!conversation || !conversation.isGroup) {
    return null
  }

  const memberNames = (conversation.participants || [])
    .slice(0, 4)
    .map(p => p.displayName || p.username)
    .filter(Boolean)
    .join(' ')

  return (
    <Avatar
      src={conversation.groupAvatarUrl}
      alt={conversation.groupName || 'Group'}
      name={memberNames || conversation.groupName || 'Group'}
      size={size}
    />
  )
}

export default GroupAvatar
