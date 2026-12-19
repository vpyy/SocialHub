import { useState, useEffect, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import {
  Search as SearchIcon,
  Users,
  FileText,
  Hash,
  ArrowRight,
  AlertCircle,
  Loader2,
} from "lucide-react";
import PostCard from "../components/PostCard";
import { formatPostTimestamp } from "../utils/dateUtils";
import searchService from "../services/searchService";

export default function Search() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion();
  const query = searchParams.get("q") || "";
  const debounceTimeout = useRef(null);

  // Active tab state: 'users' | 'posts' | 'hashtags'
  const tabParam = searchParams.get("tab");
  const validTabs = ["users", "posts", "hashtags"];
  const [activeTab, setActiveTab] = useState(
    validTabs.includes(tabParam) ? tabParam : "users",
  );

  // Search states
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Sync activeTab when URL ?tab=... changes (e.g. clicking a hashtag from Discover or PostCard)
  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setError("");
      return;
    }

    // Clear previous timeout
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }

    // Debounce search - wait 300ms after user stops typing
    debounceTimeout.current = setTimeout(() => {
      fetchResults();
    }, 300);

    return () => {
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }
    };
  }, [query, activeTab]);

  const fetchResults = async () => {
    let cancelled = false;
    setLoading(true);
    setError("");

    try {
      let data = [];
      if (activeTab === "users") {
        data = await searchService.searchUsers(query);
      } else if (activeTab === "posts") {
        data = await searchService.searchPosts(query);
      } else if (activeTab === "hashtags") {
        data = await searchService.searchHashtags(query);
      }
      if (!cancelled) {
        setResults(Array.isArray(data) ? data : (data?.content ?? []));
      }
    } catch (err) {
      if (!cancelled) {
        console.error("Search error:", err);
        setError(err?.response?.data?.message || t("search.failed"));
        setResults([]);
      }
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }

    return () => {
      cancelled = true;
    };
  };

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchParams({ q: value, tab: activeTab }, { replace: true });
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    const next = { tab };
    if (query) next.q = query;
    setSearchParams(next, { replace: true });
  };

  return (
    <section className="w-full max-w-4xl mx-auto min-h-full pb-8 px-3 sm:px-4 flex flex-col">
      {/* Sticky Glass Header + Search Input + Tabs */}
      <header className="sticky top-0 z-20 mb-5 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/40 dark:border-white/10 shadow-lg shadow-black/5 px-4 sm:px-6 py-4 space-y-3">
        <div className="relative">
          <SearchIcon
            size={20}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-zinc-400"
          />
          <input
            type="text"
            value={query}
            onChange={handleSearchChange}
            placeholder={t("search.placeholder")}
            className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-white/50 dark:bg-white/5 text-zinc-900 dark:text-zinc-100 placeholder-zinc-500 dark:placeholder-zinc-400 text-sm outline-none focus:ring-2 focus:ring-emerald-400/60 border border-white/30 dark:border-white/10 transition-all"
          />
        </div>

        {/* Glass Pill Tabs */}
        <div className="flex gap-2 p-1 rounded-2xl bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10">
          <button
            onClick={() => handleTabChange("users")}
            className={`flex-1 py-2 px-3 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "users"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            <Users size={16} />
            <span>{t("search.usersTab")}</span>
          </button>

          <button
            onClick={() => handleTabChange("posts")}
            className={`flex-1 py-2 px-3 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "posts"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            <FileText size={16} />
            <span>{t("search.postsTab")}</span>
          </button>

          <button
            onClick={() => handleTabChange("hashtags")}
            className={`flex-1 py-2 px-3 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "hashtags"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            <Hash size={16} />
            <span>{t("search.hashtagsTab")}</span>
          </button>
        </div>
      </header>

      {/* Content */}
      <motion.div
        key={`${activeTab}-${query ? "hasq" : "noq"}`}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="flex-1 space-y-3"
      >
        {/* Loading state */}
        {loading && (
          <div className="glass p-10 text-center flex flex-col items-center gap-3">
            <Loader2
              size={28}
              className="animate-spin text-emerald-600 dark:text-emerald-400"
            />
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              {t("search.searching")}
            </p>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="glass p-5 border-rose-300/60 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-3">
            <AlertCircle size={20} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && results.length === 0 && query && (
          <div className="glass py-16 text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100/80 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-300 mx-auto mb-3">
              <SearchIcon size={28} />
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {t("search.noResults")}
            </h3>
            <p className="text-zinc-600 dark:text-zinc-300 text-sm mt-1 max-w-xs mx-auto">
              {t("search.noResultsDesc", { query })}
            </p>
          </div>
        )}

        {/* No search query */}
        {!loading && !error && results.length === 0 && !query && (
          <div className="glass py-16 text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100/80 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-300 mx-auto mb-3">
              <SearchIcon size={28} />
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {t("search.emptyTitle")}
            </h3>
            <p className="text-zinc-600 dark:text-zinc-300 text-sm mt-1 max-w-xs mx-auto">
              {t("search.emptyDesc")}
            </p>
          </div>
        )}

        {/* Users results */}
        {activeTab === "users" && !loading && results.length > 0 && (
          <div className="space-y-2.5">
            {results.map((user) => {
              const initial = (user.displayName || user.username || "U")
                .charAt(0)
                .toUpperCase();
              return (
                <Link
                  key={user.id}
                  to={`/profile/${user.username}`}
                  className="card-glass p-4 rounded-2xl hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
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
                    <div className="min-w-0 flex-1">
                      <p className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {user.displayName || user.username}
                      </p>
                      <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 truncate">
                        @{user.username}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    size={20}
                    className="text-zinc-500 dark:text-zinc-400 shrink-0"
                  />
                </Link>
              );
            })}
          </div>
        )}

        {/* Posts results */}
        {activeTab === "posts" && !loading && results.length > 0 && (
          <div className="space-y-4">
            {results.map((post) => (
              <PostCard
                key={post.id}
                post={{
                  ...post,
                  author: {
                    id: post.authorId,
                    username: post.authorUsername,
                    displayName: post.authorDisplayName,
                    avatarUrl: post.authorAvatarUrl,
                  },
                  createdAt: formatPostTimestamp(post.createdAt),
                }}
                onLike={() => {}}
                onBookmark={() => {}}
              />
            ))}
          </div>
        )}

        {/* Hashtags results */}
        {activeTab === "hashtags" && !loading && results.length > 0 && (
          <div className="space-y-4">
            {results.map((post) => (
              <PostCard
                key={post.id}
                post={{
                  ...post,
                  author: {
                    id: post.authorId,
                    username: post.authorUsername,
                    displayName: post.authorDisplayName,
                    avatarUrl: post.authorAvatarUrl,
                  },
                  createdAt: formatPostTimestamp(post.createdAt),
                }}
                onLike={() => {}}
                onBookmark={() => {}}
              />
            ))}
          </div>
        )}
      </motion.div>
    </section>
  );
}
