import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { X, Plus } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import notificationService from "../../services/notificationService";
import chatService from "../../services/chatService";
import ThemeToggle from "../ThemeToggle";
import { useTheme } from "../../hooks/useTheme";
import Avatar from "../ui/Avatar";
import Modal from "../ui/Modal";
import { cn } from "../../utils/cn";
import { useAuth } from "../../context/AuthContext";

export default function Sidebar({ user, navigate, location }) {
  const { i18n, t } = useTranslation();
  const { logout } = useAuth();
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showSwitchAccountModal, setShowSwitchAccountModal] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const profilePath = user?.username
    ? `/profile/${user.username}`
    : "/profile/me";

  // Load saved accounts from localStorage
  useEffect(() => {
    const accounts = JSON.parse(localStorage.getItem("savedAccounts") || "[]");
    setSavedAccounts(accounts);
  }, []);

  // Save current account to savedAccounts if not already saved
  useEffect(() => {
    if (user?.id) {
      const accounts = JSON.parse(
        localStorage.getItem("savedAccounts") || "[]",
      );
      const existingIndex = accounts.findIndex((acc) => acc.id === user.id);

      const currentAccountData = {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        token: localStorage.getItem("token"),
        lastUsed: Date.now(),
      };

      if (existingIndex >= 0) {
        // Update existing account
        accounts[existingIndex] = currentAccountData;
      } else {
        // Add new account
        accounts.push(currentAccountData);
      }

      localStorage.setItem("savedAccounts", JSON.stringify(accounts));
      setSavedAccounts(accounts);
    }
  }, [user]);

  // Poll unread notification count every 2s for real-time updates
  useEffect(() => {
    const fetchCount = async () => {
      try {
        const res = await notificationService.getUnreadCount();
        setUnreadNotifs(res?.data?.count ?? res?.count ?? 0);
      } catch {
        /* silent */
      }
    };
    fetchCount();
    const id = setInterval(fetchCount, 2000); // Changed from 30s to 2s for real-time
    return () => clearInterval(id);
  }, []);

  // Poll unread message count every 2s for real-time updates
  useEffect(() => {
    const fetchMessageCount = async () => {
      try {
        const res = await chatService.getConversations(0, 1000);
        const data = res?.data ?? res;
        const convs = data?.content ?? [];
        const totalUnread = convs.reduce(
          (sum, conv) => sum + (conv.unreadCount ?? 0),
          0,
        );
        setUnreadMessages(totalUnread);
      } catch {
        /* silent */
      }
    };
    fetchMessageCount();
    const id = setInterval(fetchMessageCount, 2000);
    return () => clearInterval(id);
  }, []);

  const navItems = [
    { icon: "home", labelKey: "nav.home", path: "/", fill: true },
    {
      icon: "search",
      labelKey: "nav.discover",
      path: "/discover",
      fill: false,
    },
    {
      icon: "notifications",
      labelKey: "nav.notifications",
      path: "/notifications",
      fill: false,
      badge:
        unreadNotifs > 0
          ? String(unreadNotifs > 99 ? "99+" : unreadNotifs)
          : null,
    },
    {
      icon: "chat_bubble",
      labelKey: "nav.messages",
      path: "/messages",
      fill: false,
      badge:
        unreadMessages > 0
          ? String(unreadMessages > 99 ? "99+" : unreadMessages)
          : null,
    },
    {
      icon: "bookmark",
      labelKey: "nav.bookmarks",
      path: "/bookmarks",
      fill: false,
    },
    { icon: "person", labelKey: "nav.profile", path: profilePath, fill: false },
    {
      icon: "settings",
      labelKey: "nav.settings",
      path: "/settings",
      fill: false,
    },
  ];

  const isActive = (path) => location.pathname === path;

  const handleGoToProfile = () => {
    setShowUserDropdown(false);
    navigate(profilePath);
  };

  const handleSwitchAccount = () => {
    setShowUserDropdown(false);
    setShowSwitchAccountModal(true);
  };

  const handleSelectAccount = (account) => {
    // Switch to selected account
    localStorage.setItem("token", account.token);
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: account.id,
        username: account.username,
        displayName: account.displayName,
        avatarUrl: account.avatarUrl,
      }),
    );

    // Update last used time
    const accounts = JSON.parse(localStorage.getItem("savedAccounts") || "[]");
    const updatedAccounts = accounts.map((acc) =>
      acc.id === account.id ? { ...acc, lastUsed: Date.now() } : acc,
    );
    localStorage.setItem("savedAccounts", JSON.stringify(updatedAccounts));

    // Reload page to refresh with new account
    window.location.href = "/";
  };

  const handleRemoveAccount = (accountId, e) => {
    e.stopPropagation();

    if (accountId === user?.id) {
      alert("Không thể xóa tài khoản đang sử dụng");
      return;
    }

    if (!confirm("Bạn có chắc muốn xóa tài khoản này khỏi danh sách?")) {
      return;
    }

    const accounts = JSON.parse(localStorage.getItem("savedAccounts") || "[]");
    const updatedAccounts = accounts.filter((acc) => acc.id !== accountId);
    localStorage.setItem("savedAccounts", JSON.stringify(updatedAccounts));
    setSavedAccounts(updatedAccounts);
  };

  const handleAddNewAccount = () => {
    setShowSwitchAccountModal(false);
    // Don't clear current account data, just navigate to login
    navigate("/login?add=true");
  };

  const handleLogout = () => {
    setShowUserDropdown(false);
    // Use logout from AuthContext - this will:
    // 1. Clear refresh timer
    // 2. Call backend logout API
    // 3. Disconnect websocket
    // 4. Clear tokens and user data
    // 5. Update React state
    logout();
    navigate("/login");
  };

  const changeLanguage = (langCode) => {
    i18n.changeLanguage(langCode);
    localStorage.setItem("language", langCode);
    setShowLanguageMenu(false);
  };

  const languages = [
    { code: "vi", name: "Tiếng Việt", flag: "🇻🇳" },
    { code: "en", name: "English", flag: "🇺🇸" },
  ];

  const currentLanguage =
    languages.find((lang) => lang.code === i18n.language) || languages[0];

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchInput.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchInput.trim())}&tab=posts`);
    }
  };

  return (
    <aside className="w-64 fixed left-3 top-3 bottom-3 h-auto flex-shrink-0 hidden md:flex flex-col justify-between overflow-y-auto custom-scrollbar glass-strong z-30 select-none p-4 rounded-r-3xl">
      <div className="flex flex-col gap-5">
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30 flex-shrink-0">
            <span className="material-symbols-outlined fill-icon text-white">
              hub
            </span>
          </div>
          <div>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100 block leading-tight tracking-tight">
              SocialHub
            </span>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 block leading-none">
              {t("common.tagline")}
            </span>
          </div>
        </Link>

        {/* Search bar */}
        <form onSubmit={handleSearch} className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-500 dark:text-slate-400 text-[18px]">
            search
          </span>
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("common.searchPlaceholder")}
            className="w-full pl-9 pr-3 py-2.5 bg-white/50 dark:bg-white/5 backdrop-blur-md rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-400/60 border border-white/40 dark:border-white/10 transition-all"
          />
        </form>

        {/* Navigation */}
        <nav className="flex flex-col gap-1.5">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center justify-between px-4 py-3 rounded-xl font-medium transition-all duration-150 active:scale-[0.98]",
                isActive(item.path)
                  ? "bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-semibold shadow-lg shadow-indigo-500/25"
                  : "text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white",
              )}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`material-symbols-outlined ${item.fill ? "fill-icon" : ""}`}
                >
                  {item.icon}
                </span>
                <span className="text-sm font-semibold">
                  {t(item.labelKey)}
                </span>
              </div>
              {item.badge && (
                <span className="bg-red-500 text-white text-xs font-medium px-2 py-0.5 rounded-md">
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>
      </div>

      {/* User Card */}
      <div className="border-t border-white/40 dark:border-white/10 pt-3 relative">
        <div className="flex items-center justify-between px-2 py-2">
          <ThemeToggle />
          <div
            onClick={() => setShowUserDropdown(!showUserDropdown)}
            className="flex items-center justify-between p-2 rounded-xl hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer transition-colors flex-1 ml-2"
          >
            <div className="flex items-center gap-3 overflow-hidden">
              <Avatar
                src={user?.avatarUrl}
                name={user?.displayName || "User"}
                size="md"
              />
              <div className="truncate min-w-0">
                <p className="text-sm font-semibold leading-tight text-slate-900 dark:text-slate-100 truncate">
                  {user?.displayName || "User"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  @{user?.username || "user"}
                </p>
              </div>
            </div>
            <span className="ml-1 text-slate-600 dark:text-slate-400">⋮</span>
          </div>
        </div>

        {/* Dropdown */}
        <AnimatePresence>
          {showUserDropdown && (
            <motion.div
              initial={
                prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.97 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 6, scale: 0.97 }
              }
              transition={{ duration: 0.15, ease: "easeOut" }}
              className="absolute bottom-16 left-0 right-0 glass backdrop-blur-2xl shadow-xl p-2 flex flex-col gap-1 z-40 rounded-2xl"
            >
              <button
                onClick={handleSwitchAccount}
                className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10 rounded-lg transition-colors"
              >
                <span className="material-symbols-outlined text-slate-600 dark:text-slate-400">
                  switch_account
                </span>
                <span>{t("auth.switchAccount")}</span>
              </button>
              <div className="h-px bg-white/40 dark:bg-white/10 my-1"></div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors w-full"
              >
                <span className="material-symbols-outlined">logout</span>
                <span>{t("auth.logout")}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Switch Account Modal */}
      <Modal
        open={showSwitchAccountModal}
        onClose={() => setShowSwitchAccountModal(false)}
        title={t("auth.switchAccount")}
      >
        <div className="space-y-2">
          {savedAccounts
            .sort((a, b) => b.lastUsed - a.lastUsed)
            .map((account) => (
              <div
                key={account.id}
                onClick={() => handleSelectAccount(account)}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all",
                  account.id === user?.id
                    ? "bg-indigo-500/15 border-2 border-indigo-500"
                    : "hover:bg-white/50 dark:hover:bg-white/10 border-2 border-transparent",
                )}
              >
                <Avatar
                  src={account.avatarUrl}
                  name={account.displayName}
                  size="lg"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {account.displayName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    @{account.username}
                  </p>
                </div>
                {account.id === user?.id && (
                  <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-500/15 px-2 py-1 rounded-md">
                    {t("auth.currentlyUsing")}
                  </span>
                )}
                {account.id !== user?.id && (
                  <button
                    onClick={(e) => handleRemoveAccount(account.id, e)}
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-full transition-colors"
                    title={t("common.delete")}
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            ))}

          {/* Add New Account Button */}
          <button
            onClick={handleAddNewAccount}
            className="w-full mt-4 flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300/60 dark:border-white/20 rounded-xl hover:border-indigo-500 hover:bg-indigo-500/10 transition-all text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            <Plus size={18} />
            <span className="font-medium">{t("auth.addNewAccount")}</span>
          </button>
        </div>
      </Modal>
    </aside>
  );
}
