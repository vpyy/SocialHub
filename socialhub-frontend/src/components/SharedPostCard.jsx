import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Loader2, FileText, User } from "lucide-react";
import Avatar from "./ui/Avatar";

/**
 * SharedPostCard - Display shared post preview in chat messages
 * Shows post author, content, media preview with proper error handling
 */
export default function SharedPostCard({
  sharedPost,
  sharedPostId,
  loading = false,
  error = false,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleClick = () => {
    if (sharedPost?.id) {
      navigate(`/post/${sharedPost.id}`);
    } else if (sharedPostId && !error) {
      // Try to navigate even if post data not loaded yet
      navigate(`/post/${sharedPostId}`);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-xl bg-white/40 dark:bg-white/10 border border-white/30 dark:border-white/10 max-w-sm">
        <Loader2 size={20} className="animate-spin text-indigo-600" />
        <span className="text-sm text-slate-600 dark:text-slate-400">
          {t("messages.loadingPost", { defaultValue: "Đang tải bài viết..." })}
        </span>
      </div>
    );
  }

  // Error or deleted post state
  if (error || !sharedPost) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-xl bg-rose-50/60 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/30 max-w-sm">
        <AlertTriangle
          size={20}
          className="text-rose-600 dark:text-rose-400 shrink-0"
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-rose-900 dark:text-rose-200">
            {t("messages.postUnavailable", {
              defaultValue: "Bài viết không khả dụng",
            })}
          </p>
          <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">
            {t("messages.postDeleted", {
              defaultValue: "Bài viết đã bị xóa hoặc bạn không có quyền xem",
            })}
          </p>
        </div>
      </div>
    );
  }

  // Normal post preview
  const firstMedia = sharedPost.media?.[0];
  const hasMultipleMedia = sharedPost.media && sharedPost.media.length > 1;
  const contentPreview = sharedPost.content?.substring(0, 100) || "";
  const shouldTruncate = sharedPost.content && sharedPost.content.length > 100;

  return (
    <button
      onClick={handleClick}
      className="flex flex-col gap-3 p-3 rounded-xl bg-white/50 dark:bg-white/10 border border-white/30 dark:border-white/10 hover:bg-white/70 dark:hover:bg-white/15 transition-all cursor-pointer text-left max-w-sm group"
    >
      {/* Post header - Author info */}
      <div className="flex items-center gap-2">
        {sharedPost.authorAvatarUrl ? (
          <Avatar
            src={sharedPost.authorAvatarUrl}
            name={sharedPost.authorDisplayName}
            size="xs"
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shrink-0">
            <User size={14} className="text-white" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {sharedPost.authorDisplayName ||
              t("common.user", { defaultValue: "Người dùng" })}
          </p>
          {sharedPost.authorUsername && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              @{sharedPost.authorUsername}
            </p>
          )}
        </div>
        <div className="shrink-0">
          <FileText
            size={16}
            className="text-indigo-600 dark:text-indigo-400"
          />
        </div>
      </div>

      {/* Post content */}
      {contentPreview && (
        <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap">
          {contentPreview}
          {shouldTruncate && "..."}
        </p>
      )}

      {/* Post media preview */}
      {firstMedia && (
        <div className="relative rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800">
          {firstMedia.type === "IMAGE" ? (
            <img
              src={firstMedia.url}
              alt="Post media"
              className="w-full h-32 object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : firstMedia.type === "VIDEO" ? (
            <video
              src={firstMedia.url}
              className="w-full h-32 object-cover"
              preload="metadata"
            />
          ) : null}
          {hasMultipleMedia && (
            <div className="absolute top-2 right-2 px-2 py-1 rounded-md bg-black/60 backdrop-blur-sm text-white text-xs font-medium">
              +{sharedPost.media.length - 1}
            </div>
          )}
        </div>
      )}

      {/* Post stats */}
      <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
        {sharedPost.likeCount > 0 && (
          <span>
            {sharedPost.likeCount} {t("post.likes", { defaultValue: "thích" })}
          </span>
        )}
        {sharedPost.commentCount > 0 && (
          <span>
            {sharedPost.commentCount}{" "}
            {t("post.comments", { defaultValue: "bình luận" })}
          </span>
        )}
        {sharedPost.shareCount > 0 && (
          <span>
            {sharedPost.shareCount}{" "}
            {t("post.shares", { defaultValue: "chia sẻ" })}
          </span>
        )}
      </div>

      {/* Hover indicator */}
      <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
        {t("messages.clickToView", { defaultValue: "Nhấn để xem bài viết" })}
      </div>
    </button>
  );
}
