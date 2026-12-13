import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Home, Search, Bell, MessageCircle, Bookmark } from 'lucide-react'
import Avatar from '../ui/Avatar'
import useUnreadCounts from '../../hooks/useUnreadCounts'
import { cn } from '../../utils/cn'

/**
 * Header glass nổi — dùng trên mobile (< md), Sidebar chiếm việc điều hướng trên desktop.
 */
export default function Header({ user }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { unreadNotifs, unreadMessages } = useUnreadCounts()
  const profilePath = user?.username ? `/profile/${user.username}` : '/profile/me'

  const items = [
    { to: '/', icon: Home, label: t('nav.home'), active: pathname === '/' },
    { to: '/discover', icon: Search, label: t('nav.discover'), active: pathname === '/discover' },
    { to: '/notifications', icon: Bell, label: t('nav.notifications'), active: pathname.startsWith('/notifications'), badge: unreadNotifs },
    { to: '/messages', icon: MessageCircle, label: t('nav.messages'), active: pathname.startsWith('/messages'), badge: unreadMessages },
    { to: '/bookmarks', icon: Bookmark, label: t('nav.bookmarks'), active: pathname.startsWith('/bookmarks') },
  ]

  return (
    <header className="md:hidden sticky top-3 z-40 mx-3 glass-strong px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
      <Link to="/" className="flex items-center gap-2 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/30 shrink-0">
          <span className="material-symbols-outlined fill-icon !text-[18px]">hub</span>
        </div>
        {/* Thu nhỏ/ẩn chữ khi hẹp để không đè nav */}
        <span className="font-bold tracking-tight text-slate-900 dark:text-slate-100 text-sm truncate hidden min-[380px]:inline">SocialHub</span>
      </Link>

      <nav className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        {items.map(({ to, icon: Icon, label, active, badge }) => (
          <Link
            key={to}
            to={to}
            aria-label={label}
            className={cn(
              'relative p-2 rounded-xl transition-colors',
              active
                ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-md shadow-indigo-500/25'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10'
            )}
          >
            <Icon size={20} strokeWidth={1.75} />
            {badge > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-1 ring-white/70 dark:ring-white/20">
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </Link>
        ))}
        <Link to={profilePath} className="ml-1">
          <Avatar src={user?.avatarUrl} name={user?.displayName} size="sm" />
        </Link>
      </nav>
    </header>
  )
}
