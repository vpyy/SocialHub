import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Search,
  Bell,
  Settings,
  LogOut,
  Users,
  Bookmark,
  User as UserIcon,
} from "lucide-react";
import Avatar from "../ui/Avatar";
import ThemeToggle from "../ThemeToggle";
import SwitchAccountModal from "./SwitchAccountModal";
import useUnreadCounts from "../../hooks/useUnreadCounts";
import { useAuth } from "../../context/AuthContext";
import { cn } from "../../utils/cn";

/**
 * Header glass nổi — dùng trên mobile (< md), kết hợp với MobileBottomNav ở đáy.
 */
export default function Header({ user }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { unreadNotifs } = useUnreadCounts();

  const [menuOpen, setMenuOpen] = useState(false);
  const [showSwitchAccountModal, setShowSwitchAccountModal] = useState(false);
  const menuRef = useRef(null);

  const profilePath = user?.username
    ? `/profile/${user.username}`
    : "/profile/me";

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [menuOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate("/login");
  };

  return (
    <>
      <header className="md:hidden shrink-0 z-40 mx-2.5 mt-2 mb-1 glass-strong px-3 py-2 flex items-center justify-between gap-2 relative">
        <Link to="/" className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/30 shrink-0">
            <span className="material-symbols-outlined fill-icon !text-[18px]">
              hub
            </span>
          </div>
          <span className="font-bold tracking-tight text-zinc-900 dark:text-zinc-100 text-sm truncate">
            SocialHub
          </span>
        </Link>

        <nav className="flex items-center gap-1 shrink-0">
          <Link
            to="/search"
            aria-label={t("common.search")}
            className={cn(
              "relative p-2 rounded-xl transition-colors",
              pathname.startsWith("/search")
                ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/50 dark:hover:bg-white/10",
            )}
          >
            <Search size={20} strokeWidth={1.75} />
          </Link>

          <Link
            to="/notifications"
            aria-label={t("nav.notifications")}
            className={cn(
              "relative p-2 rounded-xl transition-colors",
              pathname.startsWith("/notifications")
                ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/50 dark:hover:bg-white/10",
            )}
          >
            <Bell size={20} strokeWidth={1.75} />
            {unreadNotifs > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-1 ring-white/70 dark:ring-white/20">
                {unreadNotifs > 99 ? "99+" : unreadNotifs}
              </span>
            )}
          </Link>

          <Link
            to="/settings"
            aria-label={t("nav.settings")}
            className={cn(
              "relative p-2 rounded-xl transition-colors",
              pathname.startsWith("/settings")
                ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/50 dark:hover:bg-white/10",
            )}
          >
            <Settings size={20} strokeWidth={1.75} />
          </Link>

          <ThemeToggle />

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={t("nav.profile")}
              aria-expanded={menuOpen}
              className="ml-0.5 flex items-center rounded-full ring-2 ring-transparent hover:ring-emerald-400/50 transition-all"
            >
              <Avatar src={user?.avatarUrl} name={user?.displayName} size="sm" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 glass-strong backdrop-blur-2xl shadow-xl p-2 flex flex-col gap-1 z-50 rounded-2xl">
                <div className="px-3 py-2 border-b border-white/30 dark:border-white/10 mb-1">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {user?.displayName || "User"}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    @{user?.username || "user"}
                  </p>
                </div>

                <Link
                  to={profilePath}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white/50 dark:hover:bg-white/10 rounded-xl transition-colors"
                >
                  <UserIcon size={17} />
                  <span>{t("nav.profile")}</span>
                </Link>

                <Link
                  to="/bookmarks"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white/50 dark:hover:bg-white/10 rounded-xl transition-colors"
                >
                  <Bookmark size={17} />
                  <span>{t("nav.bookmarks")}</span>
                </Link>

                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white/50 dark:hover:bg-white/10 rounded-xl transition-colors"
                >
                  <Settings size={17} />
                  <span>{t("nav.settings")}</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowSwitchAccountModal(true);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white/50 dark:hover:bg-white/10 rounded-xl transition-colors w-full text-left"
                >
                  <Users size={17} />
                  <span>{t("auth.switchAccount")}</span>
                </button>

                <div className="h-px bg-white/40 dark:bg-white/10 my-1" />

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors w-full text-left"
                >
                  <LogOut size={17} />
                  <span>{t("auth.logout")}</span>
                </button>
              </div>
            )}
          </div>
        </nav>
      </header>

      <SwitchAccountModal
        open={showSwitchAccountModal}
        onClose={() => setShowSwitchAccountModal(false)}
        user={user}
      />
    </>
  );
}
