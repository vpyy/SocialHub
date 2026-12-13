import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, AlertCircle } from "lucide-react";
import postService from "../services/postService";
import PostCard from "../components/PostCard";

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) {
      setError("Post ID is missing");
      return;
    }

    const fetchPost = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await postService.getPostById(id);
        const postData = response?.data || response;

        if (!postData) {
          setError(t("post.notFound"));
          return;
        }

        const convertedPost = convertToFrontendFormat(postData);
        setPost(convertedPost);
      } catch (err) {
        console.error("Error fetching post:", err);
        setError(t("common.error"));
      } finally {
        setLoading(false);
      }
    };

    fetchPost();
  }, [id, t]);

  const convertToFrontendFormat = (backendPost) => {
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
      videoUrl: videoItem ? videoItem.url : null,
      media: backendPost.media || [],
      visibility: backendPost.visibility || "PUBLIC",
      likes: backendPost.likeCount || 0,
      comments: backendPost.commentCount || 0,
      repostCount: backendPost.repostCount || 0,
      shareCount: backendPost.shareCount || 0,
      shares: backendPost.shareCount || 0, // Keep for backward compatibility
      isLiked: backendPost.likedByCurrentUser || false,
      repostedByCurrentUser: backendPost.repostedByCurrentUser || false,
      isReposted: backendPost.repostedByCurrentUser || false, // Keep for backward compatibility
      isBookmarked: backendPost.isBookmarkedByCurrentUser || false,
      createdAt: formatTimestamp(backendPost.createdAt),
      privacy: backendPost.visibility?.toLowerCase() || "public",
      hashtags: backendPost.hashtags || [],
    };
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return "Vừa xong";

    const now = new Date();
    const postTime = new Date(timestamp);
    const diffMs = now - postTime;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "Vừa xong";
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays < 7) return `${diffDays}d`;
    return postTime.toLocaleDateString("vi-VN");
  };

  return (
    <section className="flex-1 w-full max-w-3xl mx-auto border-x border-white/20 dark:border-white/5 min-h-screen pb-20">
      {/* Header — sticky glass */}
      <div className="sticky top-0 z-20 bg-white/60 dark:bg-white/5 backdrop-blur-xl border-b border-white/20 dark:border-white/10 px-4 md:px-6 py-3 flex items-center gap-3 shrink-0">
        <button
          onClick={() => navigate(-1)}
          className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          title={t("common.back")}
        >
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">
          {t("post.title")}
        </h1>
      </div>

      {/* Content */}
      <div className="px-4 md:px-6 py-6">
        {loading && (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-2 border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent" />
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="card-glass p-6 rounded-2xl flex flex-col items-center gap-3 max-w-sm">
              <AlertCircle
                size={48}
                className="text-red-500 dark:text-red-400"
              />
              <p className="text-center text-slate-700 dark:text-slate-200 font-semibold">
                {error}
              </p>
              <button
                onClick={() => navigate("/")}
                className="text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold transition-colors"
              >
                {t("post.backToHome")}
              </button>
            </div>
          </div>
        )}

        {!loading && !error && post && (
          <div className="card-glass rounded-2xl overflow-hidden border border-white/20 dark:border-white/10">
            <PostCard
              post={post}
              showCommentsDefault={true}
              noBorder={true}
              onLike={() => {}}
              onBookmark={() => {}}
              onUpdate={() => {}}
              onDelete={() => navigate("/")}
            />
          </div>
        )}

        {!loading && !error && !post && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="card-glass p-6 rounded-2xl flex flex-col items-center gap-3 max-w-sm">
              <div className="text-5xl">📰</div>
              <p className="text-center text-slate-600 dark:text-slate-300">
                {t("post.notFound")}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
