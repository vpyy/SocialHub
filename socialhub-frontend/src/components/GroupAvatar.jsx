import Avatar from './ui/Avatar'

export function GroupAvatar({ conversation, size = 'md' }) {
  if (!conversation || !conversation.isGroup) {
    return null
  }

  const groupName = conversation.groupName ||
    (conversation.participants || [])
      .slice(0, 4)
      .map((participant) => participant.displayName || participant.username || '')
      .filter(Boolean)
      .join(' ') ||
    'Group'

  return (
    <Avatar
      src={conversation.groupAvatarUrl}
      alt={groupName}
      name={groupName}
      size={size}
    />
  )
}

export default GroupAvatar
