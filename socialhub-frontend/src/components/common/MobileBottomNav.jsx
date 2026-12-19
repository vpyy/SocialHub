import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Home,
  Compass,
  MessageCircle,
  Bookmark,
  User,
} from "lucide-react";
import useUnreadCounts from "../../hooks/useUnreadCounts";
import { cn } from "../../utils/cn";

export default function MobileBottomNav({ user }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { unreadMessages } = useUnreadCounts();
  const profilePath = user?.username
    ? `/profile/${user.username}`
    : "/profile/me";

  const items = [
    {
      to: "/",
      icon: Home,
      label: t("nav.home"),
      active: pathname === "/",
    },
    {
      to: "/discover",
      icon: Compass,
      label: t("nav.discover"),
      active: pathname.startsWith("/discover"),
    },
    {
      to: "/messages",
      icon: MessageCircle,
      label: t("nav.messages"),
      active: pathname.startsWith("/messages"),
      badge: unreadMessages,
    },
    {
      to: "/bookmarks",
      icon: Bookmark,
      label: t("nav.bookmarks"),
      active: pathname.startsWith("/bookmarks"),
    },
    {
      to: profilePath,
      icon: User,
      label: t("nav.profile"),
      active: pathname.startsWith("/profile"),
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden shrink-0 mx-2.5 mb-2 glass-strong px-2 py-1.5 flex items-center justify-around gap-1 z-40"
    >
      {items.map(({ to, icon: Icon, label, active, badge }) => (
        <Link
          key={to}
          to={to}
          aria-label={label}
          className={cn(
            "relative flex flex-col items-center justify-center flex-1 py-1.5 px-1 rounded-xl transition-all min-w-0",
            active
              ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25"
              : "text-zinc-600 dark:text-zinc-300 hover:bg-white/50 dark:hover:bg-white/10",
          )}
        >
          <div className="relative">
            <Icon size={20} strokeWidth={1.85} />
            {badge > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-1 ring-white/80 dark:ring-zinc-900">
                {badge > 99 ? "99+" : badge}
              </span>
            )}
          </div>
          <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full">
            {label}
          </span>
        </Link>
      ))}
    </nav>
  );
}
