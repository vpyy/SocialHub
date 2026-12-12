import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../context/AuthContext";
import userService from "../services/userService";
import blockService from "../services/blockService";
import api from "../services/api";
import {
  Settings as SettingsIcon,
  Moon,
  Sun,
  Bell,
  Lock,
  Shield,
  Trash2,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Users,
  Smartphone,
} from "lucide-react";

export default function Settings() {
  const navigate = useNavigate();
  const { i18n, t } = useTranslation();
  const { isDark, toggleTheme } = useTheme();
  const { logout } = useAuth();

  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("display");

  // Blocked users state
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [blockedLoading, setBlockedLoading] = useState(false);
  const [blockedError, setBlockedError] = useState("");

  // Password tab state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  // Notifications state
  const [notifSettings, setNotifSettings] = useState({
    likeNotif: true,
    commentNotif: true,
    followNotif: true,
    messageNotif: true,
  });
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState("");
  const [notifSuccess, setNotifSuccess] = useState("");

  // Security/Sessions state
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState("");

  // Load user data on mount
  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (raw) {
      try {
        const u = JSON.parse(raw);
        setUser(u);
      } catch (e) {
        console.error("Parse error:", e);
      }
    }

    const saved = localStorage.getItem("notifSettings");
    if (saved) {
      try {
        setNotifSettings(JSON.parse(saved));
      } catch (e) {
        console.error("Parse notif settings error:", e);
      }
    }

    loadBlockedUsers();
    loadSessions();
  }, []);

  const loadBlockedUsers = async () => {
    setBlockedLoading(true);
    setBlockedError("");
    try {
      const res = await blockService.getBlockedUsers();
      const data = res?.data || res;
      setBlockedUsers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error loading blocked users:", error);
      setBlockedError("Không thể tải danh sách chặn");
    } finally {
      setBlockedLoading(false);
    }
  };

  const handleUnblock = async (userId) => {
    try {
      await blockService.unblockUser(userId);
      setBlockedUsers((prev) => prev.filter((u) => u.id !== userId));
    } catch (error) {
      console.error("Error unblocking user:", error);
      setBlockedError("Không thể bỏ chặn người dùng");
    }
  };

  const loadSessions = async () => {
    setSessionsLoading(true);
    setSessionsError("");
    try {
      const response = await api.get("/auth/sessions");
      setSessions(response.data || []);
    } catch (error) {
      console.error("Error loading sessions:", error);
      setSessionsError("Không thể tải danh sách thiết bị");
    } finally {
      setSessionsLoading(false);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await api.delete(`/auth/sessions/${sessionId}`);
      setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
    } catch (error) {
      console.error("Error revoking session:", error);
      setSessionsError("Không thể đăng xuất thiết bị");
    }
  };

  const handleLogoutAllOtherDevices = async () => {
    try {
      await api.post("/auth/logout-all", { exceptCurrent: true });
      loadSessions();
    } catch (error) {
      console.error("Error logging out other devices:", error);
      setSessionsError("Không thể đăng xuất các thiết bị khác");
    }
  };

  const handlePasswordChange = async () => {
    if (!currentPassword) {
      setPasswordError("Nhập mật khẩu hiện tại");
      return;
    }
    if (!newPassword) {
      setPasswordError("Nhập mật khẩu mới");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("Mật khẩu phải ≥ 8 ký tự");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Mật khẩu xác nhận không khớp");
      return;
    }

    setPasswordLoading(true);
    setPasswordError("");
    setPasswordSuccess("");

    try {
      await userService.changePassword(currentPassword, newPassword);
      setPasswordSuccess("✅ Mật khẩu đã thay đổi. Đăng nhập lại...");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => {
        // Use logout from AuthContext for proper cleanup
        logout();
        navigate("/login");
      }, 2000);
    } catch (error) {
      console.error("Error:", error);
      setPasswordError(
        error.response?.data?.message || t("auth.changePasswordFailed"),
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleNotifToggle = (key) => {
    const updated = { ...notifSettings, [key]: !notifSettings[key] };
    setNotifSettings(updated);
  };

  const handleNotifSave = async () => {
    setNotifLoading(true);
    setNotifError("");
    setNotifSuccess("");

    try {
      localStorage.setItem("notifSettings", JSON.stringify(notifSettings));
      setNotifSuccess("✅ Cài đặt thông báo đã lưu");
      setTimeout(() => setNotifSuccess(""), 3000);
    } catch (error) {
      console.error("Error:", error);
      setNotifError("Lưu cài đặt thất bại");
    } finally {
      setNotifLoading(false);
    }
  };

  const handleLanguageChange = (lang) => {
    i18n.changeLanguage(lang);
    localStorage.setItem("language", lang);
  };

  if (!user) {
    return (
      <div className="flex flex-col w-full h-full overflow-hidden">
        <div className="flex-1 overflow-hidden min-h-0 w-full flex items-center justify-center">
          <div className="card-glass rounded-2xl p-8 flex flex-col items-center gap-4">
            <Loader2
              size={32}
              className="text-indigo-600 dark:text-indigo-400 animate-spin"
            />
            <p className="text-slate-600 dark:text-slate-300">Đang tải...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full h-full overflow-hidden">
      {/* ─── PAGE CONTENT WRAPPER ─── */}
      <div className="flex-1 overflow-hidden min-h-0 w-full">
        {/* ─── SCROLLABLE CONTENT ─── */}
        <div className="h-full overflow-y-auto">
          {/* ─── CONTENT CONTAINER ─── */}
          <div className="max-w-5xl mx-auto w-full px-2 md:px-4">
            {/* ─── STICKY HEADER ─── */}
            <div className="sticky top-0 z-30 bg-white/70 dark:bg-gray-900/70 backdrop-blur-xl border border-white/20 dark:border-white/5 px-4 md:px-6 py-2.5 flex items-center gap-4 shadow-sm rounded-2xl mt-4">
              <SettingsIcon
                size={20}
                className="text-indigo-600 dark:text-indigo-400"
              />
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {t("nav.settings")}
              </h1>
            </div>

            {/* ─── SETTINGS LAYOUT: Sidebar + Content ─── */}
            <div className="mt-4 flex gap-4 h-[calc(100vh-200px)]">
              {/* ─── SIDEBAR TABS ─── */}
              <div className="w-48 flex-shrink-0 overflow-y-auto space-y-1 p-2">
                {[
                  { key: "display", label: t("settings.display"), icon: Sun },
                  {
                    key: "language",
                    label: t("settings.language"),
                    icon: Bell,
                  },
                  {
                    key: "notifications",
                    label: t("settings.notifications"),
                    icon: Bell,
                  },
                  {
                    key: "security",
                    label: t("settings.security"),
                    icon: Shield,
                  },
                  {
                    key: "blocked",
                    label: t("settings.blocked"),
                    icon: AlertCircle,
                  },
                  {
                    key: "password",
                    label: t("settings.password"),
                    icon: Lock,
                  },
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.key}
                      onClick={() => setActiveTab(tab.key)}
                      className={`w-full px-3 py-2.5 text-sm font-medium transition-all rounded-2xl flex items-center gap-2.5 whitespace-nowrap border ${
                        activeTab === tab.key
                          ? "bg-white/70 dark:bg-indigo-900/25 ring-1 ring-indigo-400/50 border-indigo-400/50 text-indigo-600 dark:text-indigo-400"
                          : "bg-white/50 dark:bg-white/8 hover:bg-white/70 dark:hover:bg-white/12 border-white/40 dark:border-white/15 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      <Icon size={16} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* ─── TAB CONTENT AREA ─── */}
              <div className="flex-1 overflow-y-auto rounded-2xl bg-white/40 dark:bg-white/5 backdrop-blur-sm border border-white/20 dark:border-white/10 p-6">
                {/* Display Tab */}
                {activeTab === "display" && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
                      {t("settings.theme")}
                    </h2>

                    <div className="card-glass rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {isDark ? (
                            <Moon size={20} className="text-slate-500" />
                          ) : (
                            <Sun size={20} className="text-slate-500" />
                          )}
                          <div>
                            <h3 className="text-sm font-medium text-slate-900 dark:text-white">
                              {t("settings.darkMode")}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                              {isDark
                                ? "✅ " + t("common.on")
                                : "⚪ " + t("common.off")}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={toggleTheme}
                          className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                            isDark
                              ? "bg-indigo-600"
                              : "bg-slate-300 dark:bg-slate-600"
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                              isDark ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Language Tab */}
                {activeTab === "language" && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
                      {t("settings.language")}
                    </h2>

                    <div className="space-y-3">
                      {[
                        { code: "vi", name: "🇻🇳 " + t("language.vietnamese") },
                        { code: "en", name: "🇬🇧 " + t("language.english") },
                      ].map((lang) => (
                        <button
                          key={lang.code}
                          onClick={() => handleLanguageChange(lang.code)}
                          className={`w-full card-glass rounded-xl p-4 transition-all text-left font-medium border-2 ${
                            i18n.language === lang.code
                              ? "border-indigo-400/60 dark:border-indigo-400/60 ring-1 ring-indigo-400/30"
                              : "border-white/20 dark:border-white/10 hover:border-indigo-400/40"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span>{lang.name}</span>
                            {i18n.language === lang.code && (
                              <span className="text-indigo-600 dark:text-indigo-400">
                                ✓
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Notifications Tab */}
                {activeTab === "notifications" && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
                      {t("settings.notifications")}
                    </h2>

                    {notifError && (
                      <div className="bg-red-50/60 dark:bg-red-900/20 backdrop-blur-sm border border-red-200/60 dark:border-red-700/60 text-red-700 dark:text-red-400 text-sm rounded-xl p-3">
                        {notifError}
                      </div>
                    )}
                    {notifSuccess && (
                      <div className="bg-green-50/60 dark:bg-green-900/20 backdrop-blur-sm border border-green-200/60 dark:border-green-700/60 text-green-700 dark:text-green-400 text-sm rounded-xl p-3">
                        {notifSuccess}
                      </div>
                    )}

                    <div className="space-y-3">
                      {[
                        {
                          key: "likeNotif",
                          label: "❤️ " + t("post.likes"),
                          desc: "Nhận thông báo khi bài viết được thích",
                        },
                        {
                          key: "commentNotif",
                          label: "💬 " + t("post.comments"),
                          desc: "Nhận thông báo khi có bình luận mới",
                        },
                        {
                          key: "followNotif",
                          label: "👥 " + t("profile.followers"),
                          desc: "Nhận thông báo khi có người theo dõi",
                        },
                        {
                          key: "messageNotif",
                          label: "✉️ " + t("messages.messages"),
                          desc: "Nhận thông báo khi có tin nhắn mới",
                        },
                      ].map((item) => (
                        <div
                          key={item.key}
                          className="card-glass rounded-xl p-4 flex items-center justify-between"
                        >
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white">
                              {item.label}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                              {item.desc}
                            </p>
                          </div>
                          <button
                            onClick={() => handleNotifToggle(item.key)}
                            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors flex-shrink-0 ${
                              notifSettings[item.key]
                                ? "bg-indigo-600"
                                : "bg-slate-300 dark:bg-slate-600"
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                notifSettings[item.key]
                                  ? "translate-x-6"
                                  : "translate-x-1"
                              }`}
                            />
                          </button>
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={handleNotifSave}
                      disabled={notifLoading}
                      className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:shadow-lg hover:shadow-indigo-500/50 disabled:opacity-50 font-medium transition-all"
                    >
                      {notifLoading ? t("common.saving") : t("common.save")}
                    </button>
                  </div>
                )}

                {/* Security/Sessions Tab */}
                {activeTab === "security" && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
                      <Smartphone size={20} />
                      {t("messages.messages")}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                      {t("messages.startChatDesc")}
                    </p>

                    {sessionsError && (
                      <div className="bg-red-50/60 dark:bg-red-900/20 backdrop-blur-sm border border-red-200/60 dark:border-red-700/60 text-red-700 dark:text-red-400 text-sm rounded-xl p-3">
                        {sessionsError}
                      </div>
                    )}

                    {sessionsLoading ? (
                      <div className="flex justify-center py-8">
                        <Loader2
                          size={24}
                          className="text-indigo-600 dark:text-indigo-400 animate-spin"
                        />
                      </div>
                    ) : sessions.length === 0 ? (
                      <div className="card-glass rounded-xl p-12 flex flex-col items-center justify-center text-center">
                        <Smartphone
                          size={48}
                          className="text-slate-400 dark:text-slate-500 mb-3"
                        />
                        <p className="text-slate-600 dark:text-slate-400">
                          {t("messages.noMessages")}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {sessions.map((session) => (
                          <div
                            key={session.sessionId}
                            className="card-glass rounded-xl p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-medium text-slate-900 dark:text-white">
                                    {session.browser} • {session.os}
                                  </p>
                                  {session.isCurrent && (
                                    <span className="inline-block px-2 py-0.5 bg-indigo-100/60 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 text-xs font-semibold rounded-full">
                                      {t("auth.currentlyUsing")}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                  IP: {session.ip}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-500 mt-2">
                                  Đăng nhập:{" "}
                                  {new Date(
                                    session.createdAt,
                                  ).toLocaleDateString("vi-VN")}
                                  {" · "}
                                  Lần cuối:{" "}
                                  {new Date(session.lastUsedAt).toLocaleString(
                                    "vi-VN",
                                    {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      hour12: false,
                                    },
                                  )}
                                </p>
                              </div>
                              {!session.isCurrent && (
                                <button
                                  onClick={() =>
                                    handleRevokeSession(session.sessionId)
                                  }
                                  className="px-3 py-1.5 text-sm bg-red-50/60 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-100/60 dark:hover:bg-red-900/40 transition-colors font-medium whitespace-nowrap shrink-0 border border-red-200/40 dark:border-red-700/40"
                                >
                                  {t("auth.logout")}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {sessions.length > 1 && (
                      <button
                        onClick={handleLogoutAllOtherDevices}
                        className="w-full py-2.5 bg-red-50/60 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-100/60 dark:hover:bg-red-900/40 border border-red-200/60 dark:border-red-700/60 font-medium transition-all"
                      >
                        {t("common.delete")}
                      </button>
                    )}
                  </div>
                )}

                {/* Blocked Users Tab */}
                {activeTab === "blocked" && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
                      <AlertCircle size={20} />
                      {t("settings.blocked")}
                    </h2>

                    {blockedError && (
                      <div className="bg-red-50/60 dark:bg-red-900/20 backdrop-blur-sm border border-red-200/60 dark:border-red-700/60 text-red-700 dark:text-red-400 text-sm rounded-xl p-3">
                        {blockedError}
                      </div>
                    )}

                    {blockedLoading ? (
                      <div className="flex justify-center py-8">
                        <Loader2
                          size={24}
                          className="text-indigo-600 dark:text-indigo-400 animate-spin"
                        />
                      </div>
                    ) : blockedUsers.length === 0 ? (
                      <div className="card-glass rounded-xl p-12 flex flex-col items-center justify-center text-center">
                        <Users
                          size={48}
                          className="text-slate-400 dark:text-slate-500 mb-3"
                        />
                        <p className="text-slate-600 dark:text-slate-400">
                          {t("profile.noFollowers")}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {blockedUsers.map((blockedUser) => (
                          <div
                            key={blockedUser.id}
                            className="card-glass rounded-xl p-4 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              {blockedUser.avatarUrl ? (
                                <img
                                  src={blockedUser.avatarUrl}
                                  alt={blockedUser.displayName}
                                  className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/40 dark:border-white/10"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-indigo-100/60 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-sm shrink-0">
                                  {(
                                    blockedUser.displayName ||
                                    blockedUser.username ||
                                    "U"
                                  )
                                    .charAt(0)
                                    .toUpperCase()}
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-slate-900 dark:text-white truncate">
                                  {blockedUser.displayName ||
                                    blockedUser.username}
                                </p>
                                <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                                  @{blockedUser.username}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleUnblock(blockedUser.id)}
                              className="px-3 py-1.5 text-sm bg-red-50/60 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-100/60 dark:hover:bg-red-900/40 transition-colors font-medium whitespace-nowrap shrink-0 border border-red-200/40 dark:border-red-700/40"
                            >
                              {t("common.delete")}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Password Tab */}
                {activeTab === "password" && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
                      <Lock size={20} />
                      {t("auth.changePassword")}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                      Vì lý do bảo mật, bạn sẽ cần đăng nhập lại sau khi thay
                      đổi.
                    </p>

                    {passwordError && (
                      <div className="bg-red-50/60 dark:bg-red-900/20 backdrop-blur-sm border border-red-200/60 dark:border-red-700/60 text-red-700 dark:text-red-400 text-sm rounded-xl p-3">
                        {passwordError}
                      </div>
                    )}
                    {passwordSuccess && (
                      <div className="bg-green-50/60 dark:bg-green-900/20 backdrop-blur-sm border border-green-200/60 dark:border-green-700/60 text-green-700 dark:text-green-400 text-sm rounded-xl p-3">
                        {passwordSuccess}
                      </div>
                    )}

                    <div className="space-y-4">
                      {/* Current Password */}
                      <div className="relative">
                        <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1.5">
                          {t("auth.password")}
                        </label>
                        <div className="relative">
                          <input
                            type={showPasswords.current ? "text" : "password"}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            className="w-full px-4 py-2.5 bg-white/50 dark:bg-white/5 rounded-xl border border-white/30 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-indigo-400/60 focus:ring-1 focus:ring-indigo-400/60 transition-all pr-10"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowPasswords({
                                ...showPasswords,
                                current: !showPasswords.current,
                              })
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                          >
                            {showPasswords.current ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* New Password */}
                      <div className="relative">
                        <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1.5">
                          {t("auth.password")}
                        </label>
                        <div className="relative">
                          <input
                            type={showPasswords.new ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full px-4 py-2.5 bg-white/50 dark:bg-white/5 rounded-xl border border-white/30 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-indigo-400/60 focus:ring-1 focus:ring-indigo-400/60 transition-all pr-10"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowPasswords({
                                ...showPasswords,
                                new: !showPasswords.new,
                              })
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                          >
                            {showPasswords.new ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Confirm Password */}
                      <div className="relative">
                        <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1.5">
                          {t("auth.confirmPassword")}
                        </label>
                        <div className="relative">
                          <input
                            type={showPasswords.confirm ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full px-4 py-2.5 bg-white/50 dark:bg-white/5 rounded-xl border border-white/30 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-indigo-400/60 focus:ring-1 focus:ring-indigo-400/60 transition-all pr-10"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowPasswords({
                                ...showPasswords,
                                confirm: !showPasswords.confirm,
                              })
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                          >
                            {showPasswords.confirm ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={handlePasswordChange}
                      disabled={passwordLoading}
                      className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:shadow-lg hover:shadow-indigo-500/50 disabled:opacity-50 font-medium transition-all flex items-center justify-center gap-2"
                    >
                      {passwordLoading ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          {t("common.processing")}
                        </>
                      ) : (
                        t("auth.changePassword")
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
