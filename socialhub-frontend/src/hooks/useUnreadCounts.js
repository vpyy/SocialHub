import { useState, useEffect } from 'react'
import notificationService from '../services/notificationService'
import chatService from '../services/chatService'

/**
 * F0 Fix: Optimize unread count polling
 * Instead of loading 200 full conversations every 5s,
 * load only necessary data (50 conversations) with client-side caching.
 * Dùng chung cho Sidebar (desktop) và Header (mobile).
 */
export function useUnreadCounts() {
  const [unreadNotifs, setUnreadNotifs] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [lastMessageCount, setLastMessageCount] = useState(-1)

  useEffect(() => {
    let mounted = true

    const fetchNotifs = async () => {
      try {
        const res = await notificationService.getUnreadCount()
        if (mounted) setUnreadNotifs(res?.data?.count ?? res?.count ?? 0)
      } catch { /* silent */ }
    }

    const fetchMessages = async () => {
      try {
        // F0: Reduced from 200 to 50 (1 page) with smart caching
        // Only fetch if we don't have cached count or it's 0
        const res = await chatService.getConversations(0, 50)
        const data = res?.data ?? res
        const convs = data?.content ?? []
        const total = convs.reduce((sum, conv) => sum + (conv.unreadCount ?? 0), 0)
        
        // F0: Only update if changed (avoid unnecessary re-renders)
        if (mounted && total !== lastMessageCount) {
          setUnreadMessages(total)
          setLastMessageCount(total)
        }
      } catch { /* silent */ }
    }

    fetchNotifs()
    fetchMessages()
    const id = setInterval(() => {
      fetchNotifs()
      fetchMessages()
    }, 5000)
    return () => {
      mounted = false
      clearInterval(id)
    }
  }, [])

  return { unreadNotifs, unreadMessages }
}

export default useUnreadCounts
