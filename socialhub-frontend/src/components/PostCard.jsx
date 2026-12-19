import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Heart, MessageCircle, Bookmark, X } from "lucide-react";
import likeService from "../services/likeService";
import commentService from "../services/commentService";
import postService from "../services/postService";
import bookmarkService from "../services/bookmarkService";
import CommentItem from "./CommentItem";
import RepostButton from "./RepostButton";
import ShareButton from "./ShareButton";
import EngagementModal from "./EngagementModal";
import Avatar from "./ui/Avatar";
import ImageWithFallback from "./ui/ImageWithFallback";
import PostImageGrid from "./PostImageGrid";
import ImageLightbox from "./ImageLightbox";
import { getImageUploadError, validateImageFile } from "../utils/imageUpload";
import { formatPostTimestamp } from "../utils/dateUtils";

export default function PostCard({
  post,
  onLike,
  onBookmark,
  onUpdate,
  onDelete,
  showCommentsDefault = false,
  noBorder = false,
}) {
  const [showComments, setShowComments] = useState(showCommentsDefault);
  const [comments, setComments] = useState([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isLiking, setIsLiking] = useState(false);

  // Engagement modal state — only author can open likes list
  const [engagementModal, setEngagementModal] = useState({ type: null, open: false });

  // Lightbox state
  const [lightbox, setLightbox] = useState({ open: false, index: 0 });

  // Local state for optimistic updates
  const [localLiked, setLocalLiked] = useState(post.isLiked);
  const [localLikeCount, setLocalLikeCount] = useState(post.likes);
  const [localCommentCount, setLocalCommentCount] = useState(post.comments);
  const initialBookmarked =
    post.isBookmarked ??
    post.bookmarkedByCurrentUser ??
    post.bookmarked ??
    false;
  const [localBookmarked, setLocalBookmarked] = useState(initialBookmarked);

  useEffect(() => {
    setLocalBookmarked(
      post.isBookmarked ??
        post.bookmarkedByCurrentUser ??
        post.bookmarked ??
        false,
    );
  }, [post.id, post.isBookmarked, post.bookmarkedByCurrentUser, post.bookmarked]);

  // Edit/Delete menu state
  const [showMenu, setShowMenu] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editVisibility, setEditVisibility] = useState(
    post.visibility || "PUBLIC",
  );
  const [editImages, setEditImages] = useState(post.media || []);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const { t } = useTranslation();

  // Get current user
  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const isAuthor = currentUser.id === post.author?.id;
  const navigate = useNavigate();

  // Navigate to user profile
  const handleProfileClick = (e) => {
    e.stopPropagation();
    navigate(`/profile/${post.author.username}`);
  };

  // Navigate to post detail
  const handlePostClick = (e) => {
    e.stopPropagation();

    // Don't navigate if clicking on interactive elements
    if (
      e.target.closest("button") ||
      e.target.closest("a") ||
      e.target.closest("input") ||
      e.target.closest("textarea")
    ) {
      return;
    }

    // Check if post is viewable (not PRIVATE from another user)
    const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
    if (post.visibility === "PRIVATE" && post.author?.id !== currentUser.id) {
      // Don't navigate to posts user can't view
      return;
    }

    navigate(`/post/${post.id}`);
  };

  // Auto-load comments if showCommentsDefault is true
  useEffect(() => {
    if (showCommentsDefault) {
      setShowComments(true);
    }
  }, [showCommentsDefault]);

  if (!post || !post.author) {
    return (
      <article className="bg-white/70 dark:bg-white/10 p-4 md:p-6 rounded-2xl">
        <div className="text-center text-zinc-600 dark:text-zinc-300 py-8">
          <p>Không thể hiển thị bài viết này</p>
        </div>
      </article>
    );
  }

  const handleLike = async () => {
    if (isLiking) return;

    setIsLiking(true);

    // Optimistic update
    const wasLiked = localLiked;
    setLocalLiked(!wasLiked);
    setLocalLikeCount((prev) => (wasLiked ? prev - 1 : prev + 1));

    try {
      const response = await likeService.toggleLike(post.id);

      // response is ApiResponse.data → { liked, likeCount }
      const data = response?.data ?? response;
      if (data != null) {
        setLocalLiked(data.liked);
        // If server returned the true count, use it; otherwise keep optimistic value
        if (typeof data.likeCount === "number") {
          setLocalLikeCount(data.likeCount);
        }
      }
      if (onLike) onLike(post.id);
    } catch (error) {
      console.error("Error toggling like:", error);
      // Rollback optimistic update
      setLocalLiked(wasLiked);
      setLocalLikeCount((prev) => (wasLiked ? prev + 1 : prev - 1));
    } finally {
      setIsLiking(false);
    }
  };

  const handleBookmark = async () => {
    const wasBookmarked = localBookmarked;
    setLocalBookmarked(!wasBookmarked); // optimistic
    try {
      const res = await bookmarkService.toggleBookmark(post.id);
      const data = res?.data ?? res;
      if (data?.bookmarked != null) setLocalBookmarked(data.bookmarked);
      if (onBookmark) onBookmark(post.id);
    } catch (err) {
      console.error("Bookmark error:", err);
      setLocalBookmarked(wasBookmarked); // rollback
    }
  };

  const loadComments = async () => {
    if (commentsLoaded) {
      setShowComments(!showComments);
      return;
    }

    setIsLoadingComments(true);
    setShowComments(true);

    try {
      const response = await commentService.getPostComments(post.id, 0, 20);
      console.log("Comments response:", response);

      // Handle both response.data.content and response.content
      const commentsData = response.data?.content || response.content || [];
      setComments(commentsData);
      setCommentsLoaded(true);
    } catch (error) {
      console.error("Error loading comments:", error);
      setComments([]); // Set empty array on error
    } finally {
      setIsLoadingComments(false);
    }
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim() || isSubmittingComment) return;

    setIsSubmittingComment(true);

    try {
      const response = await commentService.createComment(post.id, {
        content: newComment.trim(),
        parentCommentId: null,
      });

      console.log("Create comment response:", response);

      // Handle response structure
      const newCommentData = response.data || response;
      setComments([newCommentData, ...comments]);
      setNewComment("");
      setLocalCommentCount(localCommentCount + 1);

      if (onUpdate) {
        onUpdate(post.id);
      }
    } catch (error) {
      console.error("Error creating comment:", error);
      alert("Không thể gửi bình luận. Vui lòng thử lại.");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleReply = async (parentCommentId, content) => {
    try {
      await commentService.createComment(post.id, {
        content: content.trim(),
        parentCommentId: parentCommentId,
      });

      const updatedComments = await commentService.getPostComments(
        post.id,
        0,
        20,
      );
      const commentsData =
        updatedComments.data?.content || updatedComments.content || [];
      setComments(commentsData);
      setLocalCommentCount(localCommentCount + 1);
    } catch (error) {
      console.error("Error creating reply:", error);
      throw error;
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!confirm("Bạn có chắc muốn xóa bình luận này?")) return;

    try {
      await commentService.deleteComment(commentId);

      const updatedComments = await commentService.getPostComments(
        post.id,
        0,
        20,
      );
      const commentsData =
        updatedComments.data?.content || updatedComments.content || [];
      setComments(commentsData);
      setLocalCommentCount(Math.max(0, localCommentCount - 1));
    } catch (error) {
      console.error("Error deleting comment:", error);
      alert("Không thể xóa bình luận.");
    }
  };

  // Handle edit post
  const handleEditPost = () => {
    setEditContent(post.content);
    setEditVisibility(post.visibility || "PUBLIC");
    setEditImages(post.media || []);
    setShowEditModal(true);
    setShowMenu(false);
  };

  // Handle upload image for edit
  const handleEditImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateImageFile(file, t);
    if (validationError) {
      setImageUploadError(validationError);
      e.target.value = "";
      return;
    }

    setImageUploadError("");
    setIsUploadingImage(true);
    try {
      const data = await postService.uploadMedia(file);
      if (data?.url) {
        const newImage = {
          type: "IMAGE",
          url: data.url,
        };
        setEditImages([...editImages, newImage]);
      } else {
        setImageUploadError(t("imageUpload.uploadFailed"));
      }
    } catch (error) {
      console.error("Upload error:", error);
      setImageUploadError(getImageUploadError(error, t));
    } finally {
      setIsUploadingImage(false);
      e.target.value = "";
    }
  };

  // Handle remove image from edit
  const handleRemoveEditImage = (index) => {
    setEditImages(editImages.filter((_, i) => i !== index));
  };

  // Handle update post
  const handleUpdatePost = async () => {
    if (!editContent.trim() && editImages.length === 0) {
      alert("Bài viết phải có nội dung hoặc hình ảnh");
      return;
    }

    setIsUpdating(true);
    try {
      const updatePayload = {
        content: editContent.trim(),
        visibility: editVisibility,
        media: editImages,
      };

      console.log("Update payload:", updatePayload);
      console.log("Post object:", post);

      await postService.updatePost(post.id, updatePayload);

      setShowEditModal(false);

      if (onUpdate) {
        onUpdate();
      }

      alert("Cập nhật bài viết thành công!");
      window.location.reload();
    } catch (error) {
      console.error("Error updating post:", error);
      console.error("Error response:", error.response?.data);
      alert("Không thể cập nhật bài viết. Vui lòng thử lại.");
    } finally {
      setIsUpdating(false);
    }
  };

  // Handle delete post
  const handleDeletePost = async () => {
    if (
      !confirm(
        "Bạn có chắc muốn xóa bài viết này? Hành động này không thể hoàn tác.",
      )
    )
      return;

    setShowMenu(false);

    try {
      await postService.deletePost(post.id);

      if (onDelete) {
        onDelete(post.id);
      } else if (onUpdate) {
        onUpdate();
      }

      alert("Xóa bài viết thành công!");
    } catch (error) {
      console.error("Error deleting post:", error);
      alert("Không thể xóa bài viết. Vui lòng thử lại.");
    }
  };

  return (
    <article
      className={`bg-white/70 dark:bg-white/10 rounded-2xl ${noBorder ? "p-3 md:p-4" : "p-4 md:p-5"}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2.5">
          <Avatar
            src={post.author?.avatarUrl || ""}
            name={post.author?.displayName || "User"}
            size="md"
            className="w-11 h-11 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={handleProfileClick}
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className="text-base font-semibold text-zinc-900 dark:text-white cursor-pointer hover:underline"
                onClick={handleProfileClick}
              >
                {post.author?.displayName || "Unknown User"}
              </span>
              {post.author?.isVerified && (
                <span className="material-symbols-outlined fill-icon text-emerald-600 dark:text-emerald-400 text-[18px]">
                  verified
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <span
                className="cursor-pointer hover:underline"
                onClick={handleProfileClick}
              >
                @{post.author?.username || "unknown"}
              </span>
              <span>•</span>
              <span>{formatPostTimestamp(post.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Menu button - only show for post author */}
        {isAuthor && (
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="text-zinc-400 hover:text-zinc-600 p-1.5 rounded-full hover:bg-zinc-100 transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
              </svg>
            </button>

            {/* Dropdown menu */}
            {showMenu && (
              <div className="absolute right-0 top-9 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/40 dark:border-white/10 py-1.5 min-w-[160px] z-10">
                <button
                  onClick={handleEditPost}
                  className="w-full px-4 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-white/60 dark:hover:bg-white/10 flex items-center gap-2 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Chỉnh sửa
                </button>
                <button
                  onClick={handleDeletePost}
                  className="w-full px-4 py-2 text-left text-sm text-rose-500 hover:bg-rose-500/10 flex items-center gap-2 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  Xóa bài viết
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div
        className="mb-2 text-[15px] text-zinc-900 dark:text-zinc-100 leading-relaxed whitespace-pre-wrap cursor-pointer"
        onClick={handlePostClick}
      >
        {typeof post.content === "string"
          ? post.content.split(/(#[\p{L}\p{N}_]+)/gu).map((part, idx) => {
              if (/^#[\p{L}\p{N}_]+$/u.test(part)) {
                const tagName = part.slice(1);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(
                        `/search?q=${encodeURIComponent(tagName)}&tab=hashtags`,
                      );
                    }}
                    className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium inline"
                  >
                    {part}
                  </button>
                );
              }
              return <span key={idx}>{part}</span>;
            })
          : post.content}
      </div>

      {/* Hashtags */}
      {Array.isArray(post.hashtags) && post.hashtags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {Array.from(
            new Set(
              post.hashtags
                .filter((t) => typeof t === "string" && t.trim())
                .map((t) => t.trim().replace(/^#+/, "")),
            ),
          ).map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/search?q=${encodeURIComponent(tag)}&tab=hashtags`);
              }}
              className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 dark:hover:bg-emerald-400/20 transition-colors"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Media - Images (Facebook-style grid) */}
      {(() => {
        const imageUrls = (post.media || [])
          .filter((m) => m.type === "IMAGE")
          .map((m) => m.url);
        const imgs = imageUrls.length > 0
          ? imageUrls
          : post.imageUrl
          ? [post.imageUrl]
          : [];
        return imgs.length > 0 ? (
          <PostImageGrid
            images={imgs}
            onClick={(i) => setLightbox({ open: true, index: i })}
          />
        ) : null;
      })()}

      {/* Media - Video */}
      {post.videoUrl && (
        <div
          className="mb-2 rounded-lg overflow-hidden bg-black"
          onClick={(e) => e.stopPropagation()}
        >
          <video
            src={post.videoUrl}
            controls
            className="w-full h-auto object-contain max-h-[600px]"
            preload="metadata"
          >
            Trình duyệt không hỗ trợ video.
          </video>
        </div>
      )}

      {/* Engagement Bar — lưới 5 cột đều */}
      <div className="grid grid-cols-5 mt-2">
        {/* Like Button */}
        <button
          onClick={handleLike}
          disabled={isLiking}
          className="flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-emerald-500/10 transition-colors group disabled:opacity-50"
        >
          <Heart
            size={20}
            strokeWidth={1.75}
            className={`transition-colors ${localLiked ? "text-rose-500" : "text-zinc-600 dark:text-zinc-400 group-hover:text-rose-500"}`}
            fill={localLiked ? "currentColor" : "none"}
          />
          {isAuthor ? (
            <span
              onClick={(e) => {
                e.stopPropagation();
                setEngagementModal({ type: "likes", open: true });
              }}
              className="text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:underline cursor-pointer"
            >
              {localLikeCount}
            </span>
          ) : (
            <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
              {localLikeCount}
            </span>
          )}
        </button>

        {/* Comment Button */}
        <button
          onClick={loadComments}
          className="flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-teal-500/10 transition-colors group"
        >
          <MessageCircle
            size={20}
            strokeWidth={1.75}
            className="text-zinc-600 dark:text-zinc-400 group-hover:text-teal-500"
          />
          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
            {localCommentCount}
          </span>
        </button>

        {/* Repost Button */}
        <div className="flex justify-center">
          <RepostButton
            postId={post.id}
            repostCount={post.repostCount || 0}
            isReposted={post.repostedByCurrentUser || false}
          />
        </div>

        {/* Share Button */}
        <div className="flex justify-center">
          <ShareButton
            postId={post.id}
            post={post}
            shareCount={post.shareCount || 0}
          />
        </div>

        {/* Bookmark Button */}
        <button
          onClick={handleBookmark}
          className="flex items-center justify-center py-1.5 rounded-xl hover:bg-amber-500/10 transition-colors group"
        >
          <Bookmark
            size={20}
            strokeWidth={1.75}
            className={`transition-colors ${localBookmarked ? "text-yellow-500 dark:text-yellow-400" : "text-zinc-600 dark:text-zinc-400 group-hover:text-yellow-500"}`}
            fill={localBookmarked ? "currentColor" : "none"}
          />
        </button>
      </div>

      {/* Comments Section */}
      {showComments && (
        <div className="mt-3 pt-3 border-t border-white/50 dark:border-white/10">
          {/* Comment Input */}
          <div className="flex items-start gap-2.5 mb-3">
            <img
              src={currentUser.avatarUrl || ""}
              alt="You"
              className="w-8 h-8 rounded-full object-cover bg-gradient-to-br from-emerald-500 to-teal-500"
            />
            <div className="flex-1">
              <div className="relative">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmitComment();
                    }
                  }}
                  placeholder="Viết bình luận..."
                  disabled={isSubmittingComment}
                  rows="1"
                  className="w-full px-4 py-2.5 bg-white/60 dark:bg-white/5 rounded-xl text-sm border-0 focus:bg-white/80 dark:focus:bg-white/10 outline-none resize-none disabled:opacity-50 transition-colors text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400"
                />
                <button
                  onClick={handleSubmitComment}
                  disabled={isSubmittingComment || !newComment.trim()}
                  className="absolute right-3 bottom-2.5 text-teal-500 dark:text-teal-400 hover:text-teal-600 dark:hover:text-teal-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <svg
                    className="w-5 h-5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Comments List */}
          {isLoadingComments ? (
            <div className="flex items-center justify-center py-6">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-zinc-300 border-t-teal-500"></div>
            </div>
          ) : comments.length > 0 ? (
            <div className="space-y-2.5">
              {comments
                .filter((c) => c && c.id)
                .map((comment) => (
                  <CommentItem
                    key={comment.id}
                    comment={comment}
                    onDelete={handleDeleteComment}
                    onReply={handleReply}
                    currentUserId={currentUser.id}
                  />
                ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <svg
                className="w-12 h-12 text-zinc-300 mx-auto mb-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
              <p className="text-sm text-zinc-400">Chưa có bình luận nào</p>
              <p className="text-xs text-zinc-400 mt-1">
                Hãy là người đầu tiên bình luận!
              </p>
            </div>
          )}
        </div>
      )}

      {/* Edit Post Modal */}
      {showEditModal && createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
          <div className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/40 dark:border-white/10 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/30 dark:border-white/10 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Chỉnh sửa bài viết
              </h2>
              <button
                onClick={() => setShowEditModal(false)}
                disabled={isUpdating}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10 transition-colors disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Content Textarea */}
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">
                  Nội dung
                </label>
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  placeholder="Bạn đang nghĩ gì?"
                  disabled={isUpdating}
                  className="w-full min-h-[140px] p-3 bg-white/50 dark:bg-white/5 text-zinc-900 dark:text-zinc-100 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400/50 rounded-2xl border border-white/40 dark:border-white/10 disabled:opacity-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition-colors"
                />
              </div>

              {/* Visibility Selector */}
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">
                  Ai có thể xem?
                </label>
                <select
                  value={editVisibility}
                  onChange={(e) => setEditVisibility(e.target.value)}
                  disabled={isUpdating}
                  className="w-full p-3 bg-white/50 dark:bg-white/5 text-zinc-900 dark:text-zinc-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 rounded-2xl border border-white/40 dark:border-white/10 disabled:opacity-50 transition-colors"
                >
                  <option value="PUBLIC">Công khai — Mọi người có thể xem</option>
                  <option value="FOLLOWERS">Người theo dõi — Chỉ người theo dõi tôi</option>
                  <option value="PRIVATE">Chỉ mình tôi</option>
                </select>
              </div>

              {/* Current Images */}
              {editImages.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">
                    Hình ảnh
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {editImages.map((img, index) => (
                      <div key={index} className="relative group rounded-2xl overflow-hidden">
                        <ImageWithFallback
                          src={img.url}
                          alt={`Image ${index + 1}`}
                          className="w-full h-40 rounded-2xl"
                        />
                        <button
                          onClick={() => handleRemoveEditImage(index)}
                          disabled={isUpdating}
                          className="absolute top-2 right-2 p-1.5 rounded-full bg-black/50 backdrop-blur-sm text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-rose-500/80 disabled:opacity-50"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Upload Image Button */}
              <div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleEditImageUpload}
                  id="edit-image-upload"
                  className="hidden"
                  disabled={isUpdating || isUploadingImage}
                />
                <label
                  htmlFor="edit-image-upload"
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-dashed border-white/40 dark:border-white/20 hover:border-emerald-400 hover:bg-emerald-500/5 transition-colors cursor-pointer ${
                    isUpdating || isUploadingImage ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  <svg className="w-5 h-5 text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    {isUploadingImage ? "Đang tải lên..." : "Thêm hình ảnh"}
                  </span>
                </label>
                {imageUploadError && (
                  <p className="mt-2 text-sm text-rose-500" role="alert">{imageUploadError}</p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-white/30 dark:border-white/10 flex justify-end gap-3 shrink-0">
              <button
                onClick={() => setShowEditModal(false)}
                disabled={isUpdating}
                className="px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-white/50 dark:hover:bg-white/10 rounded-xl transition-colors disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                onClick={handleUpdatePost}
                disabled={isUpdating || isUploadingImage || (!editContent.trim() && editImages.length === 0)}
                className="px-5 py-2 text-sm font-semibold bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm shadow-emerald-500/30"
              >
                {isUpdating ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </div>
        </div>
      , document.body)}

      {/* Engagement Modal — only author can open likes list */}
      {engagementModal.open && (
        <EngagementModal
          postId={post.id}
          type={engagementModal.type}
          count={localLikeCount}
          onClose={() => setEngagementModal({ type: null, open: false })}
        />
      )}

      {/* Image Lightbox */}
      {lightbox.open && (() => {
        const imgs = (post.media || [])
          .filter((m) => m.type === "IMAGE")
          .map((m) => m.url);
        const allImgs = imgs.length > 0 ? imgs : post.imageUrl ? [post.imageUrl] : [];
        return allImgs.length > 0 ? (
          <ImageLightbox
            images={allImgs}
            index={lightbox.index}
            onClose={() => setLightbox({ open: false, index: 0 })}
            onChange={(i) => setLightbox((prev) => ({ ...prev, index: i }))}
          />
        ) : null;
      })()}
    </article>
  );
}
