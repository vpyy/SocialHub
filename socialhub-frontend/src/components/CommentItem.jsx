import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MessageCircle, Trash2 } from 'lucide-react'

export default function CommentItem({ comment, onDelete, onReply, currentUserId, level = 0 }) {
  const { t } = useTranslation()
  const [showReplyInput, setShowReplyInput] = useState(false)
  const [replyContent, setReplyContent] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showReplies, setShowReplies] = useState(true)

  const isAuthor = currentUserId === comment.authorId
  const hasReplies = comment.replies && comment.replies.length > 0
  const maxLevel = 3 // Max nesting depth

  const handleSubmitReply = async () => {
    if (!replyContent.trim()) return

    setIsSubmitting(true)
    try {
      await onReply(comment.id, replyContent)
      setReplyContent('')
      setShowReplyInput(false)
    } catch (error) {
      console.error('Error submitting reply:', error)
      alert('Không thể gửi phản hồi')
    } finally {
      setIsSubmitting(false)
    }
  }

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'Vừa xong'
    
    const now = new Date()
    const commentTime = new Date(timestamp)
    const diffMs = now - commentTime
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)
    
    if (diffMins < 1) return 'Vừa xong'
    if (diffMins < 60) return `${diffMins}m`
    if (diffHours < 24) return `${diffHours}h`
    if (diffDays < 7) return `${diffDays}d`
    return commentTime.toLocaleDateString('vi-VN')
  }

  const isReply = level > 0
  const canReply = level < maxLevel

  return (
    <div className={`flex gap-2.5 py-2 ${isReply ? 'relative' : ''}`}>
      {/* Connector line for replies */}
      {isReply && (
        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gradient-to-b from-indigo-200/50 to-transparent dark:from-indigo-500/30 dark:to-transparent" />
      )}

      {/* Avatar */}
      <img
        src={comment.authorAvatarUrl || 'https://via.placeholder.com/32'}
        alt={comment.authorDisplayName}
        className="w-8 h-8 rounded-full object-cover flex-shrink-0 border border-white/40 dark:border-white/10 shadow-sm"
      />

      <div className="flex-1 min-w-0">
        {/* Comment bubble — glass card */}
        <div className="card-glass p-3 rounded-xl mb-1">
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                {comment.authorDisplayName || comment.authorUsername || 'Unknown'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                {formatTimestamp(comment.createdAt)}
              </span>
            </div>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words">
            {comment.content}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-3 ml-0 text-xs">
          {canReply && (
            <button
              onClick={() => setShowReplyInput(!showReplyInput)}
              className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold transition-colors flex items-center gap-1"
            >
              <MessageCircle size={14} />
              Trả lời
            </button>
          )}
          
          {isAuthor && (
            <button
              onClick={() => onDelete(comment.id)}
              className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-semibold transition-colors flex items-center gap-1"
            >
              <Trash2 size={14} />
              Xóa
            </button>
          )}

          {hasReplies && (
            <button
              onClick={() => setShowReplies(!showReplies)}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-300 font-semibold transition-colors"
            >
              {showReplies ? '▼' : '▶'} {comment.replies.length} phản hồi
            </button>
          )}
        </div>

        {/* Reply input box — inline */}
        {showReplyInput && (
          <div className="mt-3 flex items-start gap-2 p-2 bg-white/30 dark:bg-white/5 rounded-lg">
            <img
              src="https://via.placeholder.com/32"
              alt="Current user"
              className="w-8 h-8 rounded-full object-cover border border-white/40 dark:border-white/10 shadow-sm flex-shrink-0"
            />
            <div className="flex-1 relative flex items-center gap-1">
              <input
                type="text"
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSubmitReply()}
                placeholder="Viết phản hồi…"
                disabled={isSubmitting}
                className="flex-1 py-2 pl-3 pr-9 bg-white/60 dark:bg-white/10 rounded-full text-sm border border-white/30 dark:border-white/10 focus:outline-none focus:border-indigo-400/60 focus:ring-1 focus:ring-indigo-400/60 disabled:opacity-50 dark:text-white dark:placeholder-slate-400 transition-all"
              />
              <button
                onClick={handleSubmitReply}
                disabled={isSubmitting || !replyContent.trim()}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Gửi"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Nested replies */}
        {showReplies && hasReplies && (
          <div className="mt-2 ml-2 space-y-0 border-l border-indigo-200/40 dark:border-indigo-500/20 pl-2">
            {comment.replies.map((reply) => (
              <CommentItem
                key={reply.id}
                comment={reply}
                onDelete={onDelete}
                onReply={onReply}
                currentUserId={currentUserId}
                level={Math.min(level + 1, maxLevel)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
