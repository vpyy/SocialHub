import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bookmark, RefreshCw, AlertCircle } from 'lucide-react'
import bookmarkService from '../services/bookmarkService'

function formatTime(ts) {
  if (!ts) return ''
  const diff = Date.now() - new Date(ts)
  const m = Math.floor(diff / 60000)
  if (m < 1)  return 'Vừa xong'
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h`
  const d = Math.floor(h / 24)
  return d < 7 ? `${d}d` : new Date(ts).toLocaleDateString('vi-VN')
}

function BookmarkCard({ item, onRemove, navigate }) {
  const { t } = useTranslation()
  const post = item.post
  if (!post) return null
  const image = post.media?.find(m => m.type === 'IMAGE')?.url

  const handlePostClick = () => {
    navigate(`/post/${post.id}`)
  }

  return (
    <div className="card-glass rounded-xl border border-white/20 dark:border-white/10 hover:shadow-md dark:hover:shadow-lg transition-all group overflow-hidden hover:-translate-y-1">
      {/* Image */}
      {image ? (
        <div
          onClick={handlePostClick}
          className="aspect-video overflow-hidden cursor-pointer bg-slate-100 dark:bg-slate-700"
        >
          <img src={image} alt="post" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        </div>
      ) : (
        <div
          onClick={handlePostClick}
          className="aspect-video bg-gradient-to-br from-indigo-100/50 dark:from-indigo-900/20 to-purple-100/50 dark:to-purple-900/20 flex items-center justify-center cursor-pointer"
        >
          <div className="text-4xl">📄</div>
        </div>
      )}

      <div className="p-3">
        {/* Author */}
        <div className="flex items-center gap-2 mb-2">
          {post.authorAvatarUrl
            ? <img src={post.authorAvatarUrl} alt="" className="w-6 h-6 rounded-full object-cover flex-shrink-0" />
            : <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-xs font-bold flex-shrink-0">
                {(post.authorDisplayName || 'U')[0].toUpperCase()}
              </div>
          }
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
            {post.authorDisplayName || post.authorUsername || 'Unknown'}
          </span>
          <span className="text-xs text-slate-400 dark:text-slate-500 ml-auto shrink-0">{formatTime(item.createdAt)}</span>
        </div>

        {/* Content preview */}
        <p 
          onClick={handlePostClick}
          className="text-sm text-slate-700 dark:text-slate-300 line-clamp-2 leading-snug mb-2 cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
        >
          {post.content}
        </p>

        {/* Hashtags */}
        {post.hashtags?.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {post.hashtags.slice(0, 3).map(t => (
              <span key={t} className="text-indigo-500 dark:text-indigo-400 text-xs">#{t}</span>
            ))}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-white/20 dark:border-white/10">
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1 hover:text-red-500 cursor-pointer transition-colors">
              <span>❤️</span>
              {post.likeCount ?? 0}
            </span>
            <span className="flex items-center gap-1 hover:text-blue-500 cursor-pointer transition-colors">
              <span>💬</span>
              {post.commentCount ?? 0}
            </span>
            <span className="flex items-center gap-1 hover:text-indigo-500 cursor-pointer transition-colors">
              <span>🔄</span>
              {post.shareCount ?? 0}
            </span>
          </div>
          <button
            onClick={() => onRemove(item.postId)}
            className="p-1.5 rounded-full text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
            title={t('bookmarks.remove', { defaultValue: 'Remove from bookmarks' })}
          >
            <Bookmark size={18} className="fill-current" />
          </button>
        </div>
      </div>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="card-glass rounded-xl border border-white/20 dark:border-white/10 overflow-hidden">
      <div className="aspect-video bg-slate-200 dark:bg-slate-700 animate-pulse" />
      <div className="p-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 animate-pulse" />
          <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-24 animate-pulse" />
        </div>
        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-full animate-pulse" />
        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-3/4 animate-pulse" />
      </div>
    </div>
  )
}

export default function Bookmarks() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [items, setItems]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [page, setPage]         = useState(0)
  const [hasMore, setHasMore]   = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  const load = useCallback(async (pageNum = 0, fresh = true) => {
    if (fresh) setLoading(true); else setLoadingMore(true)
    setError(null)
    try {
      const res = await bookmarkService.getBookmarks(pageNum, 20)
      const pageData = res?.data ?? res
      const content  = pageData?.content ?? []
      setItems(prev => fresh ? content : [...prev, ...content])
      setHasMore(pageData ? !pageData.last : false)
      setPage(pageNum)
    } catch (e) {
      console.error(e)
      setError(t('post.deleteConfirm'))
    } finally {
      setLoading(false); setLoadingMore(false)
    }
  }, [t])

  useEffect(() => { load(0) }, [load])

  const handleRemove = async (postId) => {
    try {
      await bookmarkService.toggleBookmark(postId)
      setItems(prev => prev.filter(b => b.postId !== postId))
    } catch (e) { console.error(e) }
  }

  return (
    <section className="flex-1 w-full max-w-5xl mx-auto border-x border-white/20 dark:border-white/5 min-h-screen pb-20 flex flex-col">

      {/* Header — sticky glass */}
      <div className="sticky top-0 z-20 bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-2xl border border-white/20 dark:border-white/10 px-4 md:px-6 py-3 flex items-center justify-between shrink-0 mx-4 mt-4">
        <div className="flex items-center gap-2">
          <Bookmark size={20} className="text-indigo-600 dark:text-indigo-400" />
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t('nav.bookmarks')}</h1>
          {items.length > 0 && (
            <span className="text-xs text-slate-400 dark:text-slate-500 font-normal">({items.length}{hasMore ? '+' : ''})</span>
          )}
        </div>
        <button 
          onClick={() => load(0)} 
          className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 rounded-full hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
        >
          <RefreshCw size={20} />
        </button>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        {loading && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        )}

        {error && !loading && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="card-glass p-8 rounded-2xl flex flex-col items-center gap-3 max-w-sm">
              <AlertCircle size={48} className="text-red-500 dark:text-red-400" />
              <p className="text-center text-slate-700 dark:text-slate-200 font-semibold">
                {error}
              </p>
              <button 
                onClick={() => load(0)} 
                className="text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold transition-colors"
              >
                {t('common.back')}
              </button>
            </div>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-6xl mb-3 opacity-50">🔖</div>
            <p className="font-semibold text-slate-600 dark:text-slate-300 mb-1">{t('nav.bookmarks')}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">
              Nhấn vào biểu tượng bookmark trên bài viết để lưu lại đọc sau.
            </p>
          </div>
        )}

        {!loading && items.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {items.map(item => (
              <BookmarkCard
                key={item.id}
                item={item}
                onRemove={handleRemove}
                navigate={navigate}
              />
            ))}
          </div>
        )}

        {hasMore && (
          <div className="flex justify-center py-6 mt-4">
            <button
              onClick={() => load(page + 1, false)}
              disabled={loadingMore}
              className="px-6 py-2 text-sm text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-50 transition-colors font-medium"
            >
              {loadingMore ? t('common.loading') : 'Xem thêm'}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
