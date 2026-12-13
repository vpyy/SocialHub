import { useState, useEffect } from 'react'
import likeService from '../services/likeService'
import Avatar from './ui/Avatar'

export default function EngagementModal({ postId, type, count, onClose }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadUsers()
  }, [type])

  const loadUsers = async () => {
    try {
      setLoading(true)
      setError('')
      
      let response
      if (type === 'likes') {
        response = await likeService.getPostLikes(postId, 0, 100)
      }
      // Extend for comments/shares in future
      
      const data = response?.data?.content || response?.content || []
      setUsers(data)
    } catch (err) {
      console.error('Error loading engagement:', err)
      setError('Không thể tải danh sách')
    } finally {
      setLoading(false)
    }
  }

  const getTitle = () => {
    const titleMap = {
      likes: 'Người thích',
      comments: 'Bình luận',
      shares: 'Chia sẻ'
    }
    return titleMap[type] || 'Engagement'
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl max-h-96 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-zinc-200 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-zinc-900">{getTitle()}</h2>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-700 p-1 hover:bg-zinc-100 rounded-full transition-colors"
          >
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
            </div>
          ) : error ? (
            <div className="text-center py-8 text-red-500">{error}</div>
          ) : users.length > 0 ? (
            <div className="space-y-2">
              {users.map((user) => (
                <div
                  key={user.userId || user.id}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-zinc-50 transition-colors"
                >
                  <Avatar src={user.avatarUrl || ''} name={user.displayName || user.username} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 truncate">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-zinc-500 truncate">
                      @{user.username}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-zinc-500">Chưa có {getTitle().toLowerCase()}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
