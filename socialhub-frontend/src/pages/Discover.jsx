import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import {
  Compass,
  TrendingUp,
  UserSearch,
  UserPlus,
  UserCheck,
  AlertCircle,
  Loader2,
  RefreshCw,
  Hash,
  Flame,
  ChevronRight,
} from "lucide-react";
import PostCard from "../components/PostCard";
import discoverService from "../services/discoverService";
import userService from "../services/userService";
import searchService from "../services/searchService";

export default function Discover() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const token = localStorage.getItem("token");

  // Tab state: 'users' | 'posts' | 'hashtags'
  const [activeTab, setActiveTab] = useState("posts");

  // Posts state
  const [popularPosts, setPopularPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postsError, setPostsError] = useState("");

  // Users state
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");

  // Hashtags state
  const [trendingHashtags, setTrendingHashtags] = useState([]);
  const [hashtagsLoading, setHashtagsLoading] = useState(false);
  const [hashtagsError, setHashtagsError] = useState("");

  // Follow action loading state
  const [followingIds, setFollowingIds] = useState(new Set());
  const [followActionLoadingId, setFollowActionLoadingId] = useState(null);

  useEffect(() => {
    if (activeTab === "posts") {
      fetchPopularPosts();
    } else if (activeTab === "hashtags") {
      fetchTrendingHashtags();
    }
  }, [activeTab]);

  const fetchPopularPosts = async () => {
    setPostsLoading(true);
    setPostsError("");
    try {
      const data = await discoverService.getPopularPosts(20);
      setPopularPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      setPostsError(
        err?.response?.data?.message || t("discover.loadPostsError"),
      );
    } finally {
      setPostsLoading(false);
    }
  };

  const fetchTrendingHashtags = async () => {
    setHashtagsLoading(true);
    setHashtagsError("");
    try {
      const data = await searchService.getTrendingHashtags(20);
      setTrendingHashtags(Array.isArray(data) ? data : []);
    } catch (err) {
      setHashtagsError(
        err?.response?.data?.message ||
          t("discover.loadHashtagsError", {
            defaultValue: "Không thể tải trending hashtags",
          }),
      );
    } finally {
      setHashtagsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "users") {
      if (!token) {
        setUsersError(t("discover.loginToSeeSuggestionsDesc"));
        return;
      }
      fetchSuggestedUsers();
    } else if (activeTab === "hashtags") {
      fetchTrendingHashtags();
    }
  }, [activeTab]);

  const fetchSuggestedUsers = async () => {
    setUsersLoading(true);
    setUsersError("");
    try {
      const data = await discoverService.getSuggestedUsers(20);
      const list = Array.isArray(data) ? data : [];
      setSuggestedUsers(list);
      const initialFollowing = new Set(
        list.filter((user) => user.isFollowing).map((user) => user.id),
      );
      setFollowingIds(initialFollowing);
    } catch (err) {
      setUsersError(
        err?.response?.data?.message || t("discover.loadUsersError"),
      );
    } finally {
      setUsersLoading(false);
    }
  };

  const handleToggleFollow = async (userId) => {
    if (!token) {
      navigate("/login");
      return;
    }

    setFollowActionLoadingId(userId);
    try {
      const data = await userService.toggleFollow(userId);
      const isNowFollowing = Boolean(data?.following);

      if (isNowFollowing) {
        setFollowingIds((prev) => new Set([...prev, userId]));
      } else {
        setFollowingIds((prev) => {
          const newSet = new Set(prev);
          newSet.delete(userId);
          return newSet;
        });
      }

      setSuggestedUsers((prev) =>
        prev.map((user) =>
          user.id === userId ? { ...user, isFollowing: isNowFollowing } : user,
        ),
      );
    } catch (err) {
      console.error("Follow error:", err);
      alert(err?.response?.data?.message || t("common.error"));
    } finally {
      setFollowActionLoadingId(null);
    }
  };

  const isLoadingCurrent =
    (activeTab === "posts" && postsLoading) ||
    (activeTab === "users" && usersLoading) ||
    (activeTab === "hashtags" && hashtagsLoading);

  return (
    <section className="w-full max-w-4xl mx-auto min-h-screen pb-8 px-3 sm:px-4 flex flex-col">
      {/* Sticky Glass Header + Tabs */}
      <header className="sticky top-0 z-20 mb-5 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/40 dark:border-white/10 shadow-lg shadow-black/5 px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shrink-0">
              <Compass size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 truncate">
                {t("discover.title")}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 truncate">
                {t("discover.subtitle")}
              </p>
            </div>
          </div>

          <button
            onClick={() =>
              activeTab === "posts"
                ? fetchPopularPosts()
                : activeTab === "users"
                  ? fetchSuggestedUsers()
                  : fetchTrendingHashtags()
            }
            className="p-2 rounded-xl bg-white/50 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/20 text-zinc-700 dark:text-zinc-200 transition-colors shrink-0"
            title={t("messages.retry")}
          >
            <RefreshCw
              size={18}
              className={isLoadingCurrent ? "animate-spin" : ""}
            />
          </button>
        </div>

        {/* Glass Pill Tabs */}
        <div className="flex gap-1.5 sm:gap-2 p-1 rounded-2xl bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab("posts")}
            className={`flex-1 min-w-max py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${
              activeTab === "posts"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            <TrendingUp size={16} className="sm:w-[18px] sm:h-[18px] shrink-0" />
            <span>{t("discover.popularPosts")}</span>
          </button>

          <button
            onClick={() => setActiveTab("users")}
            className={`flex-1 min-w-max py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${
              activeTab === "users"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            <UserSearch size={16} className="sm:w-[18px] sm:h-[18px] shrink-0" />
            <span>{t("discover.suggestedUsers")}</span>
          </button>

          <button
            onClick={() => setActiveTab("hashtags")}
            className={`flex-1 min-w-max py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${
              activeTab === "hashtags"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            <Hash size={16} className="sm:w-[18px] sm:h-[18px] shrink-0" />
            <span>{t("discover.trendingHashtags")}</span>
          </button>
        </div>
      </header>

      {/* Content */}
      <motion.div
        key={activeTab}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="flex-1"
      >
        {/* ─── Posts Tab ─── */}
        {activeTab === "posts" && (
          <div className="space-y-4">
            {postsLoading && (
              <div className="glass p-12 flex flex-col items-center justify-center gap-3">
                <Loader2
                  size={28}
                  className="animate-spin text-emerald-600 dark:text-emerald-400"
                />
                <p className="text-sm text-zinc-700 dark:text-zinc-300">
                  {t("common.loading")}
                </p>
              </div>
            )}

            {postsError && !postsLoading && (
              <div className="glass p-6 border-rose-300/60 dark:border-rose-500/30 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-rose-700 dark:text-rose-300 text-sm">
                  <AlertCircle size={20} className="shrink-0" />
                  <span>{postsError}</span>
                </div>
                <button
                  onClick={fetchPopularPosts}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-semibold hover:scale-[1.02] transition-transform shrink-0"
                >
                  {t("messages.retry")}
                </button>
              </div>
            )}

            {!postsLoading && !postsError && popularPosts.length > 0 && (
              <div className="space-y-4">
                {popularPosts.map((item, index) => {
                  // Top 3 posts are considered "hot"
                  const isHot = index < 3;
                  const hasHighEngagement = item.engagementScore >= 20;

                  return (
                    <div key={item.post.id} className="relative">
                      {/* Hot Badge - subtle */}
                      {isHot && (
                        <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/90 text-white text-[11px] font-semibold shadow-sm">
                          <Flame size={12} />
                          <span>HOT</span>
                        </div>
                      )}

                      <PostCard
                        post={item.post}
                        onLike={() => fetchPopularPosts()}
                        onBookmark={() => {}}
                      />

                      {/* Engagement Stats Bar */}
                      <div className="flex items-center gap-2 mt-2 ml-2">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/50 dark:bg-white/10 border border-white/30 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                          <TrendingUp
                            size={14}
                            className="text-emerald-600 dark:text-emerald-400"
                          />
                          <span>
                            {item.totalEngagement} {t("discover.engagements")}
                          </span>
                        </div>

                        {hasHighEngagement && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-teal-500/20 to-teal-500/20 dark:from-teal-500/30 dark:to-teal-500/30 border border-teal-300/40 dark:border-teal-400/30 text-xs font-semibold text-teal-700 dark:text-teal-300">
                            <span>🔥 Trending</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!postsLoading && !postsError && popularPosts.length === 0 && (
              <div className="glass py-16 text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100/80 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-300 mx-auto mb-3">
                  <TrendingUp size={28} />
                </div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {t("discover.noPopularPosts")}
                </h3>
                <p className="text-zinc-600 dark:text-zinc-300 text-sm mt-1 max-w-xs mx-auto">
                  {t("discover.noPopularPostsDesc")}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── Users Tab ─── */}
        {activeTab === "users" && (
          <div>
            {usersLoading && (
              <div className="glass p-12 flex flex-col items-center justify-center gap-3">
                <Loader2
                  size={28}
                  className="animate-spin text-emerald-600 dark:text-emerald-400"
                />
                <p className="text-sm text-zinc-700 dark:text-zinc-300">
                  {t("common.loading")}
                </p>
              </div>
            )}

            {usersError && !usersLoading && token && (
              <div className="glass p-6 mb-4 border-rose-300/60 dark:border-rose-500/30 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-rose-700 dark:text-rose-300 text-sm">
                  <AlertCircle size={20} className="shrink-0" />
                  <span>{usersError}</span>
                </div>
                <button
                  onClick={fetchSuggestedUsers}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-semibold hover:scale-[1.02] transition-transform shrink-0"
                >
                  {t("messages.retry")}
                </button>
              </div>
            )}

            {!token ? (
              <div className="glass py-16 text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100/80 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-300 mx-auto mb-3">
                  <UserSearch size={28} />
                </div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {t("discover.loginToSeeSuggestions")}
                </h3>
                <p className="text-zinc-600 dark:text-zinc-300 text-sm mt-1 max-w-xs mx-auto">
                  {t("discover.loginToSeeSuggestionsDesc")}
                </p>
                <button
                  onClick={() => navigate("/login")}
                  className="mt-4 px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:scale-[1.02] hover:shadow-lg transition-all font-semibold text-sm"
                >
                  {t("auth.login")}
                </button>
              </div>
            ) : !usersLoading && !usersError && suggestedUsers.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {suggestedUsers.map((user) => {
                  const isFollowing = followingIds.has(user.id);
                  const initial = (user.displayName || user.username || "U")
                    .charAt(0)
                    .toUpperCase();
                  return (
                    <div
                      key={user.id}
                      className="card-glass p-4 rounded-2xl hover:shadow-xl hover:-translate-y-0.5 transition-all flex flex-col justify-between"
                    >
                      <div>
                        {/* User Info */}
                        <div
                          onClick={() => navigate(`/profile/${user.username}`)}
                          className="flex items-center gap-3 mb-3 cursor-pointer"
                        >
                          {user.avatarUrl ? (
                            <img
                              src={user.avatarUrl}
                              alt={user.displayName}
                              className="w-12 h-12 rounded-full object-cover border border-white/40 dark:border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
                              {initial}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <h3 className="font-bold text-zinc-900 dark:text-zinc-100 truncate hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">
                              {user.displayName || user.username}
                            </h3>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                              @{user.username}
                            </p>
                          </div>
                        </div>

                        {/* Bio */}
                        {user.bio && (
                          <p className="text-sm text-zinc-700 dark:text-zinc-300 mb-2 line-clamp-2">
                            {user.bio}
                          </p>
                        )}

                        {/* Mutual followers info */}
                        {user.mutualFollowersCount > 0 && (
                          <p className="text-xs text-zinc-600 dark:text-zinc-300 mb-2">
                            <span className="font-semibold">
                              {user.mutualFollowersCount}
                            </span>{" "}
                            {t("discover.mutualFollowers")}
                          </p>
                        )}

                        {/* Reason badge */}
                        <div className="mb-3 inline-block px-2.5 py-1 rounded-full bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                          {user.reason === "mutual_followers"
                            ? t("discover.mutualBadge")
                            : t("discover.followedByFriends")}
                        </div>
                      </div>

                      {/* Follow Button */}
                      <button
                        onClick={() => handleToggleFollow(user.id)}
                        disabled={followActionLoadingId === user.id}
                        className={`w-full py-2.5 px-4 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                          isFollowing
                            ? "bg-white/50 dark:bg-white/10 border border-zinc-300 dark:border-white/20 text-zinc-900 dark:text-zinc-100 hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-400"
                            : "bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:scale-[1.02] hover:shadow-lg hover:shadow-emerald-400/25"
                        }`}
                      >
                        {followActionLoadingId === user.id ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : isFollowing ? (
                          <>
                            <UserCheck size={16} />
                            <span>{t("discover.following")}</span>
                          </>
                        ) : (
                          <>
                            <UserPlus size={16} />
                            <span>{t("discover.follow")}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : !usersLoading && !usersError ? (
              <div className="glass py-16 text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100/80 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-300 mx-auto mb-3">
                  <UserSearch size={28} />
                </div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {t("discover.noSuggestions")}
                </h3>
                <p className="text-zinc-600 dark:text-zinc-300 text-sm mt-1 max-w-xs mx-auto">
                  {t("discover.noSuggestionsDesc")}
                </p>
              </div>
            ) : null}
          </div>
        )}

        {/* ─── Hashtags Tab ─── */}
        {activeTab === "hashtags" && (
          <div>
            {hashtagsLoading && (
              <div className="glass p-12 flex flex-col items-center justify-center gap-3">
                <Loader2
                  size={28}
                  className="animate-spin text-emerald-600 dark:text-emerald-400"
                />
                <p className="text-sm text-zinc-700 dark:text-zinc-300">
                  {t("common.loading")}
                </p>
              </div>
            )}

            {hashtagsError && !hashtagsLoading && (
              <div className="glass p-6 border-rose-300/60 dark:border-rose-500/30 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-rose-700 dark:text-rose-300 text-sm">
                  <AlertCircle size={20} className="shrink-0" />
                  <span>{hashtagsError}</span>
                </div>
                <button
                  onClick={fetchTrendingHashtags}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-semibold hover:scale-[1.02] transition-transform shrink-0"
                >
                  {t("messages.retry")}
                </button>
              </div>
            )}

            {!hashtagsLoading &&
              !hashtagsError &&
              trendingHashtags.length > 0 && (
                <div className="card-glass rounded-2xl overflow-hidden divide-y divide-zinc-200/60 dark:divide-white/10">
                  {trendingHashtags.map((hashtag, index) => (
                    <button
                      key={hashtag.hashtag}
                      type="button"
                      onClick={() =>
                        navigate(
                          `/search?q=${encodeURIComponent(hashtag.hashtag)}&tab=hashtags`,
                        )
                      }
                      className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/60 dark:hover:bg-white/5 transition-colors text-left group"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-6 text-right text-xs font-medium text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
                          {index + 1}
                        </span>
                        <span className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                          #{hashtag.hashtag}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-zinc-500 dark:text-zinc-400">
                        <span className="text-xs sm:text-sm tabular-nums">
                          {hashtag.postCount}{" "}
                          {hashtag.postCount === 1
                            ? t("discover.post")
                            : t("discover.posts")}
                        </span>
                        <ChevronRight
                          size={16}
                          className="text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}

            {!hashtagsLoading &&
              !hashtagsError &&
              trendingHashtags.length === 0 && (
                <div className="glass py-16 text-center px-4">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100/80 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-300 mx-auto mb-3">
                    <Hash size={28} />
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                    {t("discover.noTrendingHashtags")}
                  </h3>
                  <p className="text-zinc-600 dark:text-zinc-300 text-sm mt-1 max-w-xs mx-auto">
                    {t("discover.noTrendingHashtagsDesc")}
                  </p>
                </div>
              )}
          </div>
        )}
      </motion.div>
    </section>
  );
}
