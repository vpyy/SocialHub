import { useState, useEffect } from 'react'
import notificationService from '../services/notificationService'
import chatService from '../services/chatService'

/**
 * Đếm số thông báo + tin nhắn chưa đọc (poll 5s).
 * Dùng chung cho Sidebar (desktop) và Header (mobile).
 */
export function useUnreadCounts() {
  const [unreadNotifs, setUnreadNotifs] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)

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
        const res = await chatService.getConversations(0, 200)
        const data = res?.data ?? res
        const convs = data?.content ?? []
        const total = convs.reduce((sum, conv) => sum + (conv.unreadCount ?? 0), 0)
        if (mounted) setUnreadMessages(total)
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
