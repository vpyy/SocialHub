import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Bell, BellOff, Heart, MessageCircle, UserPlus,
  AtSign, Mail, CheckCheck, RefreshCw, AlertCircle
} from 'lucide-react'
import notificationService from '../services/notificationService'

function isToday(ts) {
  if (!ts) return false
  const d = new Date(ts)
  const now = new Date()
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  )
}

function Avatar({ src, name }) {
  const initials = (name || 'U')
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return src ? (
    <img src={src} alt={name} className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/40 dark:border-white/10" />
  ) : (
    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
      {initials}
    </div>
  )
}

function NotificationItem({ notif, onRead, navigate, t }) {
  const formatTime = (ts) => {
    if (!ts) return ''
    const diff = Date.now() - new Date(ts)
    const m = Math.floor(diff / 60000)
    if (m < 1) return t('notifications.justNow')
    if (m < 60) return t('notifications.minutesAgo', { count: m })
    const h = Math.floor(m / 60)
    if (h < 24) return t('notifications.hoursAgo', { count: h })
    const d = Math.floor(h / 24)
    return d < 7 ? t('notifications.daysAgo', { count: d }) : new Date(ts).toLocaleDateString('vi-VN')
  }

  const TYPE_META = {
    LIKE: {
      Icon: Heart,
      color: 'text-rose-500',
      bg: 'bg-rose-100 dark:bg-rose-900/40',
      label: t('notifications.likedPost'),
    },
    COMMENT: {
      Icon: MessageCircle,
      color: 'text-sky-500',
      bg: 'bg-sky-100 dark:bg-sky-900/40',
      label: t('notifications.commentedPost'),
    },
    FOLLOW: {
      Icon: UserPlus,
      color: 'text-indigo-500',
      bg: 'bg-indigo-100 dark:bg-indigo-900/40',
      label: t('notifications.followedYou'),
    },
    MENTION: {
      Icon: AtSign,
      color: 'text-purple-500',
      bg: 'bg-purple-100 dark:bg-purple-900/40',
      label: t('notifications.mentionedYou'),
    },
    MESSAGE: {
      Icon: Mail,
      color: 'text-emerald-500',
      bg: 'bg-emerald-100 dark:bg-emerald-900/40',
      label: t('notifications.sentMessage'),
    },
  }

  const meta = TYPE_META[notif.type] || TYPE_META.LIKE
  const TypeIcon = meta.Icon

  const handleClick = () => {
    if (!notif.isRead && notif.id) onRead(notif.id)

    if (notif.type === 'LIKE' || notif.type === 'COMMENT') {
      if (notif.postId) {
        navigate(`/post/${notif.postId}`)
      } else {
        navigate('/')
      }
    } else if (notif.type === 'FOLLOW' || notif.type === 'MENTION') {
      if (notif.actorUsername) navigate(`/profile/${notif.actorUsername}`)
    } else if (notif.type === 'MESSAGE') {
      navigate('/messages')
    }
  }

  return (
    <div
      onClick={handleClick}
      className={`flex items-start gap-3 px-4 md:px-6 py-4 cursor-pointer transition-colors border-b border-white/20 dark:border-white/10 last:border-b-0 hover:bg-white/50 dark:hover:bg-white/10 ${
        !notif.isRead ? 'bg-indigo-50/60 dark:bg-indigo-950/30' : ''
      }`}
    >
      {/* Actor avatar + type icon */}
      <div className="relative shrink-0 mt-0.5">
        <Avatar src={notif.actorAvatarUrl} name={notif.actorDisplayName} />
        <span className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ${meta.bg} flex items-center justify-center ring-2 ring-white/70 dark:ring-slate-900`}>
          <TypeIcon size={11} className={meta.color} />
        </span>
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-slate-900 dark:text-slate-100 leading-snug">
          <span className="font-semibold">
            {notif.actorDisplayName || notif.actorUsername || t('notifications.someone')}
          </span>{' '}
          <span className="text-slate-700 dark:text-slate-300">{meta.label}</span>
        </p>
        {notif.postContentPreview && (
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            &quot;{notif.postContentPreview}&quot;
          </p>
        )}
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{formatTime(notif.createdAt)}</p>
      </div>

      {/* Unread dot */}
      {!notif.isRead && (
        <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 shrink-0 mt-1.5 shadow-sm" />
      )}
    </div>
  )
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 px-4 py-4 border-b border-white/20 dark:border-white/10 last:border-b-0 animate-pulse">
      <div className="w-10 h-10 rounded-full bg-slate-200/80 dark:bg-slate-700/60 shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3 bg-slate-200/80 dark:bg-slate-700/60 rounded w-3/4" />
        <div className="h-3 bg-slate-200/80 dark:bg-slate-700/60 rounded w-1/2" />
      </div>
    </div>
  )
}

export default function Notifications() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [filter, setFilter] = useState('all') // 'all' | 'unread'

  const load = useCallback(async (pageNum = 0, fresh = true) => {
    if (fresh) setLoading(true)
    else setLoadingMore(true)
    setError(null)
    try {
      const res = await notificationService.getNotifications(pageNum, 20)
      const pageData = res?.data ?? res
      const items = pageData?.content ?? []
      setNotifications(prev => (fresh ? items : [...prev, ...items]))
      setHasMore(pageData ? !pageData.last : false)
      setPage(pageNum)

      const countRes = await notificationService.getUnreadCount()
      setUnreadCount(countRes?.data?.count ?? countRes?.count ?? 0)
    } catch (e) {
      console.error(e)
      setError(t('notifications.loadError'))
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [t])

  useEffect(() => {
    load(0)
  }, [load])

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead()
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
      setUnreadCount(0)
    } catch (e) {
      console.error(e)
    }
  }

  const handleMarkOneRead = async (id) => {
    try {
      await notificationService.markOneRead(id)
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, isRead: true } : n)))
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch (e) {
      console.error(e)
    }
  }

  const displayed = useMemo(
    () => (filter === 'unread' ? notifications.filter(n => !n.isRead) : notifications),
    [filter, notifications]
  )

  const { todayItems, earlierItems } = useMemo(() => {
    const today = []
    const earlier = []
    displayed.forEach(item => {
      if (isToday(item.createdAt)) today.push(item)
      else earlier.push(item)
    })
    return { todayItems: today, earlierItems: earlier }
  }, [displayed])

  return (
    <section className="w-full max-w-4xl mx-auto min-h-screen pb-24 px-3 sm:px-4 flex flex-col">
      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-20 mb-5 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/40 dark:border-white/10 shadow-lg shadow-black/5 px-4 md:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow">
            <Bell size={18} />
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            {t('notifications.title')}
          </h1>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-bold rounded-full shadow-sm">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Filter tabs */}
          <div className="flex rounded-xl bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10 p-0.5 text-xs">
            {['all', 'unread'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  filter === f
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/10'
                }`}
              >
                {f === 'all' ? t('notifications.all') : t('notifications.unread')}
              </button>
            ))}
          </div>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="px-3 py-1.5 rounded-xl bg-white/50 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/20 border border-white/30 dark:border-white/10 text-xs text-indigo-600 dark:text-indigo-300 font-semibold flex items-center gap-1.5 transition-colors"
            >
              <CheckCheck size={15} />
              <span>{t('notifications.markAllRead')}</span>
            </button>
          )}

          <button
            onClick={() => load(0)}
            className="p-2 text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10 transition-colors rounded-xl"
            title={t('messages.retry')}
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      {/* Content */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="flex-1 space-y-5"
      >
        {loading && (
          <div className="card-glass rounded-2xl overflow-hidden">
            {[...Array(6)].map((_, i) => <SkeletonRow key={i} />)}
          </div>
        )}

        {error && !loading && (
          <div className="glass p-8 flex flex-col items-center gap-3 text-center">
            <AlertCircle size={32} className="text-rose-500" />
            <p className="text-sm text-rose-700 dark:text-rose-300 font-medium">{error}</p>
            <button
              onClick={() => load(0)}
              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-semibold hover:scale-[1.02] transition-transform"
            >
              {t('messages.retry')}
            </button>
          </div>
        )}

        {!loading && !error && displayed.length === 0 && (
          <div className="glass flex flex-col items-center justify-center py-20 text-center px-6">
            <div className="w-16 h-16 rounded-2xl bg-indigo-100/80 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-300 mb-3">
              <BellOff size={30} />
            </div>
            <p className="font-bold text-slate-900 dark:text-slate-100 mb-1">
              {filter === 'unread' ? t('notifications.emptyUnread') : t('notifications.emptyAll')}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xs">
              {t('notifications.emptyDesc')}
            </p>
          </div>
        )}

        {/* Group: Today */}
        {!loading && !error && todayItems.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 px-2">
              {t('notifications.today')}
            </h2>
            <div className="card-glass rounded-2xl overflow-hidden">
              {todayItems.map((n, idx) => (
                <NotificationItem
                  key={n.id || `today_${idx}_${n.createdAt || idx}`}
                  notif={n}
                  onRead={handleMarkOneRead}
                  navigate={navigate}
                  t={t}
                />
              ))}
            </div>
          </div>
        )}

        {/* Group: Earlier */}
        {!loading && !error && earlierItems.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 px-2">
              {t('notifications.earlier')}
            </h2>
            <div className="card-glass rounded-2xl overflow-hidden">
              {earlierItems.map((n, idx) => (
                <NotificationItem
                  key={n.id || `earlier_${idx}_${n.createdAt || idx}`}
                  notif={n}
                  onRead={handleMarkOneRead}
                  navigate={navigate}
                  t={t}
                />
              ))}
            </div>
          </div>
        )}

        {hasMore && filter === 'all' && !loading && (
          <div className="flex justify-center py-2">
            <button
              onClick={() => load(page + 1, false)}
              disabled={loadingMore}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl hover:scale-[1.02] hover:shadow-lg disabled:opacity-50 transition-all"
            >
              {loadingMore ? t('notifications.loadingMore') : t('notifications.loadMore')}
            </button>
          </div>
        )}
      </motion.div>
    </section>
  )
}
