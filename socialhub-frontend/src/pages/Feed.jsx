import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import PostCard from "../components/PostCard";
import CreatePostBar from "../components/CreatePostBar";
import postService from "../services/postService";
import { useInfiniteScroll } from "../hooks/useInfiniteScroll";

export default function Feed() {
  const { t } = useTranslation();
  const [feedTab, setFeedTab] = useState("for-you");
  const [posts, setPosts] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  // Infinite scroll target
  const observerTarget = useInfiniteScroll(
    () => setPage((p) => p + 1),
    hasMore,
    loading,
    300, // trigger 300px from bottom
  );

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      try {
        setUser(JSON.parse(userData));
      } catch (error) {
        console.error("Failed to parse user:", error);
        // If user data is corrupted, we should not create a fake user
        // The MainLayout will redirect to login
      }
    }
    // No fallback Test User - if no user, MainLayout will handle redirect
  }, []);

  // Fetch feed data
  useEffect(() => {
    fetchFeed();
  }, [feedTab, page]);

  const fetchFeed = async () => {
    try {
      setLoading(true);
      setError(null);

      let response;
      if (feedTab === "for-you") {
        // For You: Show all PUBLIC and FOLLOWERS posts (excluding PRIVATE from others)
        response = await postService.getFeed(page, 20);
      } else {
        // Following: Show only posts from followed users
        response = await postService.getFollowingFeed(page, 20);
      }

      console.log("Feed response:", response);

      // Handle ApiResponse wrapper structure
      const feedData = response.data || response;

      if (feedData && feedData.content) {
        let newPosts = feedData.content.map((post) =>
          convertToFrontendFormat(post),
        );

        // Shuffle posts on first load (page 0) for randomized feed
        if (page === 0) {
          newPosts = shuffleArray(newPosts);
        }

        console.log("Converted posts:", newPosts);
        setPosts(page === 0 ? newPosts : [...posts, ...newPosts]);
        setHasMore(!feedData.last);
      } else {
        console.error("Unexpected response structure:", response);
      }
    } catch (err) {
      console.error("Error fetching feed:", err);
      setError("Không thể tải bài viết. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  // Convert backend format to frontend format
  const convertToFrontendFormat = (backendPost) => {
    // Extract image and video URLs from the media array [{type, url}]
    const images = (backendPost.media || [])
      .filter((m) => m.type === "IMAGE")
      .map((m) => m.url);
    const videoItem = (backendPost.media || []).find((m) => m.type === "VIDEO");

    return {
      id: backendPost.id,
      author: {
        id: backendPost.authorId,
        displayName:
          backendPost.authorDisplayName ||
          backendPost.authorUsername ||
          "Unknown User",
        username: backendPost.authorUsername || "unknown",
        avatarUrl:
          backendPost.authorAvatarUrl || "https://via.placeholder.com/40",
        isVerified: false,
      },
      content: backendPost.content,
      imageUrl: images.length > 0 ? images[0] : null,
      imageCaption: images.length > 0 ? "Image" : null,
      videoUrl: videoItem ? videoItem.url : null,
      media: backendPost.media || [], // Keep original media array for editing
      visibility: backendPost.visibility || "PUBLIC", // Keep original visibility
      likes: backendPost.likeCount || 0,
      comments: backendPost.commentCount || 0,
      repostCount: backendPost.repostCount || 0,
      shareCount: backendPost.shareCount || 0,
      shares: backendPost.shareCount || 0, // Keep for backward compatibility
      isLiked: backendPost.likedByCurrentUser || false,
      repostedByCurrentUser: backendPost.repostedByCurrentUser || false,
      isReposted: backendPost.repostedByCurrentUser || false, // Keep for backward compatibility
      isBookmarked: false,
      createdAt: formatTimestamp(backendPost.createdAt),
      privacy: backendPost.visibility?.toLowerCase() || "public",
      hashtags: backendPost.hashtags || [],
    };
  };

  // Format timestamp to relative time
  const formatTimestamp = (timestamp) => {
    if (!timestamp) return "Vừa xong";

    const now = new Date();
    const postTime = new Date(timestamp);
    const diffMs = now - postTime;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "Vừa xong";
    if (diffMins < 60) return `${diffMins} phút trước`;
    if (diffHours < 24) return `${diffHours} giờ trước`;
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return postTime.toLocaleDateString("vi-VN");
  };

  // Fisher-Yates shuffle algorithm
  const shuffleArray = (array) => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  const handleLike = (postId) => {
    setPosts(
      posts.map((post) =>
        post.id === postId
          ? {
              ...post,
              isLiked: !post.isLiked,
              likes: post.isLiked ? post.likes - 1 : post.likes + 1,
            }
          : post,
      ),
    );
  };

  const handleBookmark = (postId) => {
    setPosts(
      posts.map((post) =>
        post.id === postId
          ? { ...post, isBookmarked: !post.isBookmarked }
          : post,
      ),
    );
  };

  const handlePostCreated = (newPost) => {
    // Refresh feed when new post is created
    setPage(0);
    fetchFeed();
  };

  const handlePostDeleted = (postId) => {
    // Remove deleted post from UI
    setPosts(posts.filter((post) => post.id !== postId));
  };

  const handleTabChange = (tab) => {
    setFeedTab(tab);
    setPage(0);
    setPosts([]);
  };

  return (
    <section className="w-full flex-1 min-w-0 flex flex-col min-h-0 md:h-full pb-20 md:pb-0">
      <div className="flex-1 min-h-0 flex justify-center gap-6">
        {/* Cột nội dung chính — căn giữa, max-w-3xl */}
        <div className="w-full max-w-3xl flex flex-col min-h-0 flex-1 md:flex-none md:h-full px-3 sm:px-0">
          {/* Header dính — glass blur */}
          <header className="sticky top-0 z-20 -mx-3 sm:mx-0 mb-4 px-4 sm:px-5 py-3 flex items-center justify-between rounded-none sm:rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border-y sm:border border-white/40 dark:border-white/10 shadow-sm">
            <h1 className="text-lg md:text-xl font-bold text-slate-900 dark:text-white truncate mr-3">
              {user?.displayName
                ? t("feed.welcome", { name: user.displayName })
                : t("feed.home")}
            </h1>

            <div className="flex items-center gap-3 sm:gap-5 ml-auto">
              <button
                onClick={() => handleTabChange("for-you")}
                className={`pb-1 text-sm md:text-base transition-all whitespace-nowrap border-b-2 ${
                  feedTab === "for-you"
                    ? "text-indigo-600 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400 font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border-transparent"
                }`}
              >
                {t("feed.forYou")}
              </button>
              <button
                onClick={() => handleTabChange("following")}
                className={`pb-1 text-sm md:text-base transition-all whitespace-nowrap border-b-2 ${
                  feedTab === "following"
                    ? "text-indigo-600 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400 font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border-transparent"
                }`}
              >
                {t("feed.following")}
              </button>

              <button
                onClick={() => window.location.reload()}
                aria-label={t("common.more")}
                className="p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 rounded-full transition-colors shrink-0"
              >
                <RefreshCw size={20} strokeWidth={1.75} />
              </button>
            </div>
          </header>

          {/* Create Post Bar */}
          <CreatePostBar onPostCreated={handlePostCreated} />

          {/* Posts Feed — scrollable, card cách nhau gap-4, không đường kẻ */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-4 pb-8">
            {loading && posts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mb-4"></div>
                <p className="text-slate-600 dark:text-slate-300">
                  {t("post.loading")}
                </p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center py-12 px-4">
                <span className="text-6xl mb-4">⚠️</span>
                <p className="text-red-600 dark:text-red-400 text-center mb-4">
                  {error}
                </p>
                <button
                  onClick={() => fetchFeed()}
                  className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-full hover:opacity-90 transition-opacity"
                >
                  Thử lại
                </button>
              </div>
            ) : posts.length > 0 ? (
              <>
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onLike={handleLike}
                    onBookmark={handleBookmark}
                    onUpdate={fetchFeed}
                    onDelete={handlePostDeleted}
                  />
                ))}
                {/* Infinite scroll trigger element */}
                {hasMore && (
                  <div ref={observerTarget} className="py-8 text-center">
                    {loading ? (
                      <div className="flex justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                      </div>
                    ) : (
                      <p className="text-slate-500 dark:text-slate-400">
                        Scroll to load more...
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 px-4">
                <span className="material-symbols-outlined text-6xl text-slate-400 dark:text-slate-600 mb-4">
                  inbox
                </span>
                <p className="text-slate-800 dark:text-slate-200 text-center mb-2">
                  Chưa có bài viết nào
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400 text-center">
                  Hãy tạo bài viết đầu tiên của bạn!
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar - chỉ hiện màn rộng, nằm cạnh cột giữa */}
        <aside className="hidden xl:block w-64 shrink-0 py-1">
          <div className="glass p-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              Có thể bạn quan tâm
            </h3>
            <div className="space-y-3">
              {["#WebDevelopment", "#ReactJS", "#MongoDB", "#FullStack"].map(
                (tag) => (
                  <div
                    key={tag}
                    className="p-3 rounded-xl hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer transition-colors"
                  >
                    <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {tag}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      127.5K posts
                    </p>
                  </div>
                ),
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
