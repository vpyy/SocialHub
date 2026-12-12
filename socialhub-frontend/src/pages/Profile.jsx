import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  MessageCircle,
  MoreVertical,
  Camera,
  AlertCircle,
  Loader2,
  Users,
  Heart,
  Share2,
  Bookmark,
  Calendar,
  Check,
  X,
  Plus,
  Pencil,
} from "lucide-react";
import PostCard from "../components/PostCard";
import userService from "../services/userService";
import postService from "../services/postService";
import chatService from "../services/chatService";
import blockService from "../services/blockService";
import bookmarkService from "../services/bookmarkService";

// Hàm tạo avatar chữ cái đầu
function getInitialAvatar(displayName, username) {
  const name = displayName || username || "";
  const initial = name.charAt(0).toUpperCase();
  const bgColors = [
    "bg-indigo-500",
    "bg-purple-500",
    "bg-pink-500",
    "bg-blue-500",
    "bg-green-500",
  ];
  const bgColor = bgColors[name.charCodeAt(0) % bgColors.length];

  return (
    <div
      className={`w-full h-full ${bgColor} flex items-center justify-center text-white font-bold text-lg`}
    >
      {initial}
    </div>
  );
}

// CSS to hide scrollbar
const scrollbarHideStyle = `
  .scrollbar-none::-webkit-scrollbar {
    display: none;
  }
  .scrollbar-none {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
`;

export default function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // File input refs
  const avatarFileInputRef = useRef(null);
  const coverFileInputRef = useRef(null);

  // Current logged in user & token
  const token = localStorage.getItem("token");
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const stored = localStorage.getItem("user");
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  });

  // ──────────────────────────────────────────────────────
  // Profile data states
  // ──────────────────────────────────────────────────────
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Tabs state: 'posts' | 'reposts' | 'liked' | 'bookmarks' (bookmarks only if isSelf)
  const [activeTab, setActiveTab] = useState("posts");

  // Modal state for followers/following
  const [modalType, setModalType] = useState(null);

  // Posts tab: infinite scroll pagination
  const [posts, setPosts] = useState([]);
  const [postsPage, setPostsPage] = useState(0);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postsHasMore, setPostsHasMore] = useState(true);

  // Reposts & Liked Posts (lazy-loaded)
  const [reposts, setReposts] = useState([]);
  const [repostsLoading, setRepostsLoading] = useState(false);
  const [repostsLoaded, setRepostsLoaded] = useState(false);

  const [likedPosts, setLikedPosts] = useState([]);
  const [likedPostsLoading, setLikedPostsLoading] = useState(false);
  const [likedPostsLoaded, setLikedPostsLoaded] = useState(false);

  // Bookmarks (for own profile only)
  const [bookmarks, setBookmarks] = useState([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(false);
  const [bookmarksLoaded, setBookmarksLoaded] = useState(false);

  // Followers & Following lists
  const [followers, setFollowers] = useState([]);
  const [followersLoading, setFollowersLoading] = useState(false);
  const [followersLoaded, setFollowersLoaded] = useState(false);

  const [following, setFollowing] = useState([]);
  const [followingLoading, setFollowingLoading] = useState(false);
  const [followingLoaded, setFollowingLoaded] = useState(false);

  // Follow/Unfollow action loading state
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // Edit profile modal states
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    displayName: "",
    bio: "",
    avatarUrl: "",
    coverUrl: "",
  });
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Message & block states
  const [messageSending, setMessageSending] = useState(false);
  const [showMenuOptions, setShowMenuOptions] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);

  // ──────────────────────────────────────────────────────
  // Media Upload Handlers
  // ──────────────────────────────────────────────────────
  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setEditError(
        t("profile.invalidImageType", {
          defaultValue: "Vui lòng chọn một tệp hình ảnh hợp lệ",
        }),
      );
      return;
    }

    setEditError("");
    setUploadingMedia(true);

    try {
      const response = await postService.uploadMedia(file);
      const uploadedUrl = response?.data?.url || response?.url;

      if (uploadedUrl) {
        setEditForm((prev) => ({ ...prev, avatarUrl: uploadedUrl }));
      } else {
        setEditError(
          t("profile.uploadFailed", {
            defaultValue: "Upload thất bại, vui lòng thử lại",
          }),
        );
      }
    } catch (err) {
      console.error("Avatar upload error:", err);
      setEditError("Lỗi upload: " + (err.message || "unknown"));
    } finally {
      setUploadingMedia(false);
      if (avatarFileInputRef.current) avatarFileInputRef.current.value = "";
    }
  };

  const handleCoverFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setEditError(
        t("profile.invalidImageType", {
          defaultValue: "Vui lòng chọn một tệp hình ảnh hợp lệ",
        }),
      );
      return;
    }

    setEditError("");
    setUploadingMedia(true);

    try {
      const response = await postService.uploadMedia(file);
      const uploadedUrl = response?.data?.url || response?.url;

      if (uploadedUrl) {
        setEditForm((prev) => ({ ...prev, coverUrl: uploadedUrl }));
      } else {
        setEditError(
          t("profile.uploadFailed", {
            defaultValue: "Upload thất bại, vui lòng thử lại",
          }),
        );
      }
    } catch (err) {
      console.error("Cover upload error:", err);
      setEditError("Lỗi upload: " + (err.message || "unknown"));
    } finally {
      setUploadingMedia(false);
      if (coverFileInputRef.current) coverFileInputRef.current.value = "";
    }
  };

  // ──────────────────────────────────────────────────────
  // Fetch Profile by username
  // ──────────────────────────────────────────────────────
  const fetchProfile = useCallback(async () => {
    if (!username) return;
    setLoading(true);
    setError("");
    setFollowersLoaded(false);
    setFollowingLoaded(false);
    setFollowers([]);
    setFollowing([]);
    setRepostsLoaded(false);
    setLikedPostsLoaded(false);
    setBookmarksLoaded(false);
    setReposts([]);
    setLikedPosts([]);
    setBookmarks([]);
    setPostsPage(0);
    setPosts([]);
    setPostsHasMore(true);

    try {
      const data = await userService.getUserByUsername(username);

      // Check if blocked bidirectionally
      if (currentUser && currentUser.id !== data.id) {
        try {
          const blockStatus = await blockService.checkBlockStatus(data.id);
          if (blockStatus?.isBlocked || blockStatus?.isBlockedBy) {
            setError(
              t("profile.blocked", {
                defaultValue: "Người dùng không tìm thấy",
              }),
            );
            setProfile(null);
            setLoading(false);
            return;
          }
        } catch (blockErr) {
          console.warn("Block check failed:", blockErr);
        }
      }

      setProfile(data);
      setEditForm({
        displayName: data.displayName || "",
        bio: data.bio || "",
        avatarUrl: data.avatarUrl || data.avatar || "",
        coverUrl: data.coverUrl || data.cover || "",
      });
    } catch (err) {
      setError(t("post.notFound"));
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [username, t, currentUser]);

  // Refresh profile stats only (for follow/unfollow) - NO LONGER NEEDED
  // Backend now returns full UserProfileDto from toggleFollow endpoint

  useEffect(() => {
    fetchProfile();
    setActiveTab("posts");
  }, [fetchProfile]);

  // ──────────────────────────────────────────────────────
  // Fetch Posts with pagination
  // ──────────────────────────────────────────────────────
  const fetchPosts = useCallback(
    async (pageNum = 0) => {
      if (!profile?.id) return;

      if (pageNum === 0) {
        setPostsLoading(true);
      }

      try {
        const response = await postService.getUserPosts(
          profile.id,
          pageNum,
          10,
        );
        const data = response?.data || response;
        const content = data?.content || [];

        // Convert backend format to frontend format
        const convertedPosts = content.map((backendPost) =>
          convertToFrontendFormat(backendPost),
        );

        if (pageNum === 0) {
          setPosts(convertedPosts);
        } else {
          setPosts((prev) => [...prev, ...convertedPosts]);
        }

        setPostsHasMore(data ? !data.last : false);
        setPostsPage(pageNum);
      } catch (err) {
        console.error("Error fetching posts:", err);
      } finally {
        setPostsLoading(false);
      }
    },
    [profile?.id],
  );

  // Convert backend post format to frontend format
  const convertToFrontendFormat = (backendPost) => {
    // Debug logging
    console.log("[Profile] Converting post:", {
      id: backendPost.id,
      createdAt: backendPost.createdAt,
      author: {
        username: backendPost.authorUsername,
        displayName: backendPost.authorDisplayName,
      },
    });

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
      isBookmarked: false, // Will be loaded separately if needed
      createdAt: formatTimestamp(backendPost.createdAt),
      privacy: backendPost.visibility?.toLowerCase() || "public",
      hashtags: backendPost.hashtags || [],
    };
  };

  // Format timestamp
  const formatTimestamp = (timestamp) => {
    if (!timestamp) return "Vừa xong";

    try {
      const now = new Date();
      const postTime = new Date(timestamp);

      // Check if date is valid
      if (isNaN(postTime.getTime())) {
        console.warn("Invalid timestamp:", timestamp);
        return "Vừa xong";
      }

      const diffMs = now - postTime;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return "Vừa xong";
      if (diffMins < 60) return `${diffMins} phút trước`;
      if (diffHours < 24) return `${diffHours} giờ trước`;
      if (diffDays < 7) return `${diffDays} ngày trước`;
      return postTime.toLocaleDateString("vi-VN");
    } catch (error) {
      console.error("Error formatting timestamp:", timestamp, error);
      return "Vừa xong";
    }
  };

  // Auto-fetch posts when activeTab is "posts"
  useEffect(() => {
    if (activeTab === "posts" && posts.length === 0 && profile?.id) {
      fetchPosts(0);
    }
  }, [activeTab, posts.length, profile?.id, fetchPosts]);

  // ──────────────────────────────────────────────────────
  // Fetch Followers & Following for Modal
  // ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!profile?.id) return;

    if (modalType === "followers" && !followersLoaded) {
      setFollowersLoading(true);
      userService
        .getFollowers(profile.id)
        .then((data) => {
          setFollowers(Array.isArray(data) ? data : []);
          setFollowersLoaded(true);
        })
        .catch((err) => console.error("Failed to load followers:", err))
        .finally(() => setFollowersLoading(false));
    }

    if (modalType === "following" && !followingLoaded) {
      setFollowingLoading(true);
      userService
        .getFollowing(profile.id)
        .then((data) => {
          setFollowing(Array.isArray(data) ? data : []);
          setFollowingLoaded(true);
        })
        .catch((err) => console.error("Failed to load following:", err))
        .finally(() => setFollowingLoading(false));
    }
  }, [modalType, profile?.id, followersLoaded, followingLoaded]);

  // ──────────────────────────────────────────────────────
  // Fetch Reposts (lazy-loaded on tab switch)
  // ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!profile?.id) return;

    if (activeTab === "reposts" && !repostsLoaded) {
      setRepostsLoading(true);
      console.log(`[Profile] Fetching reposts for user ${profile.id}`);
      userService
        .getReposts(profile.id)
        .then((data) => {
          console.log("[Profile] Reposts response:", data);
          // Handle both direct array and paginated response
          const content = Array.isArray(data)
            ? data
            : data?.data?.content || data?.content || [];
          // Convert backend format to frontend format
          const convertedReposts = Array.isArray(content)
            ? content.map((backendPost) => convertToFrontendFormat(backendPost))
            : [];
          setReposts(convertedReposts);
          setRepostsLoaded(true);
        })
        .catch((err) => {
          console.error("Failed to load reposts:", err);
          setReposts([]);
          setRepostsLoaded(true);
        })
        .finally(() => setRepostsLoading(false));
    }
  }, [activeTab, profile?.id, repostsLoaded]);

  // ──────────────────────────────────────────────────────
  // Fetch Liked Posts (lazy-loaded on tab switch)
  // ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!profile?.id) return;

    if (activeTab === "liked" && !likedPostsLoaded) {
      setLikedPostsLoading(true);
      console.log(`[Profile] Fetching liked posts for user ${profile.id}`);
      userService
        .getLikedPosts(profile.id)
        .then((data) => {
          console.log("[Profile] Liked posts response:", data);
          // Handle both direct array and paginated response
          const content = Array.isArray(data)
            ? data
            : data?.data?.content || data?.content || [];
          // Convert backend format to frontend format
          const convertedLiked = Array.isArray(content)
            ? content.map((backendPost) => convertToFrontendFormat(backendPost))
            : [];
          setLikedPosts(convertedLiked);
          setLikedPostsLoaded(true);
        })
        .catch((err) => {
          console.error("Failed to load liked posts:", err);
          setLikedPosts([]);
          setLikedPostsLoaded(true);
        })
        .finally(() => setLikedPostsLoading(false));
    }
  }, [activeTab, profile?.id, likedPostsLoaded]);

  // ──────────────────────────────────────────────────────
  // Fetch Bookmarks (only if viewing own profile)
  // ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!profile?.id || !currentUser) return;
    const isSelf = profile.isSelf || currentUser.id === profile.id;

    if (isSelf && activeTab === "bookmarks" && !bookmarksLoaded) {
      setBookmarksLoading(true);
      bookmarkService
        .getBookmarks(0, 50)
        .then((data) => {
          const bookmarkList = data?.data?.content || data?.content || [];
          // Convert backend format to frontend format
          const converted = Array.isArray(bookmarkList)
            ? bookmarkList.map((post) => convertToFrontendFormat(post))
            : [];
          setBookmarks(converted);
          setBookmarksLoaded(true);
        })
        .catch((err) => {
          console.error("Failed to load bookmarks:", err);
          setBookmarks([]);
          setBookmarksLoaded(true);
        })
        .finally(() => setBookmarksLoading(false));
    }
  }, [activeTab, profile?.id, bookmarksLoaded, currentUser]);

  // ──────────────────────────────────────────────────────
  // Follow/Unfollow
  // ──────────────────────────────────────────────────────
  const handleToggleFollowProfile = async () => {
    if (!token) {
      navigate("/login");
      return;
    }
    if (!profile?.id || actionLoadingId) return;

    setActionLoadingId(profile.id);
    try {
      await userService.toggleFollow(profile.id);

      // Refresh profile stats (don't set loading to avoid full page reload)
      const updatedProfile = await userService.getUserByUsername(
        profile.username,
      );
      if (updatedProfile) {
        setProfile(updatedProfile);
      }

      // Reset followers/following list to reload on next modal open
      setFollowersLoaded(false);
      setFollowingLoaded(false);
    } catch (err) {
      console.error("Follow toggle error:", err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleToggleFollowUserInList = async (targetUser) => {
    if (!token) {
      navigate("/login");
      return;
    }
    if (actionLoadingId) return;

    setActionLoadingId(targetUser.id);
    try {
      await userService.toggleFollow(targetUser.id);

      // Update followers & following lists
      setFollowers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id ? { ...u, isFollowing: !u.isFollowing } : u,
        ),
      );

      setFollowing((prev) =>
        prev.map((u) =>
          u.id === targetUser.id ? { ...u, isFollowing: !u.isFollowing } : u,
        ),
      );
    } catch (err) {
      console.error("List follow toggle error:", err);
    } finally {
      setActionLoadingId(null);
    }
  };

  // ──────────────────────────────────────────────────────
  // Send Message
  // ──────────────────────────────────────────────────────
  const handleSendMessage = async () => {
    if (!token) {
      navigate("/login");
      return;
    }
    if (!profile?.id || messageSending) return;

    setMessageSending(true);
    try {
      const res = await chatService.startConversation(profile.id);
      const conv = res?.data ?? res;
      navigate(`/messages?convId=${conv.id}`);
    } catch (err) {
      console.error("Error starting conversation:", err);
    } finally {
      setMessageSending(false);
    }
  };

  // ──────────────────────────────────────────────────────
  // Block/Unblock
  // ──────────────────────────────────────────────────────
  const handleToggleBlock = async () => {
    if (!token) {
      navigate("/login");
      return;
    }
    if (!profile?.id) return;

    try {
      if (isBlocked) {
        await blockService.unblockUser(profile.id);
      } else {
        await blockService.blockUser(profile.id);
      }
      setIsBlocked(!isBlocked);
      setShowMenuOptions(false);
      // Thông báo thành công sẽ được xử lý bởi frontend (có thể thêm toast sau)
    } catch (err) {
      console.error("Block toggle error:", err);
    }
  };

  // ──────────────────────────────────────────────────────
  // Save Profile
  // ──────────────────────────────────────────────────────
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!token || uploadingMedia) return;

    setEditSaving(true);
    setEditError("");

    try {
      // Update profile with new displayName and bio
      await userService.updateProfile(editForm.displayName, editForm.bio);

      // Update avatar if changed
      if (editForm.avatarUrl && editForm.avatarUrl !== profile.avatarUrl) {
        await userService.updateAvatar(editForm.avatarUrl);
      }

      // Update cover if changed
      if (editForm.coverUrl && editForm.coverUrl !== profile.coverUrl) {
        await userService.updateCover(editForm.coverUrl);
      }

      // Refresh profile
      await fetchProfile();

      // Update localStorage
      const updatedUser = {
        ...currentUser,
        displayName: editForm.displayName,
        avatarUrl: editForm.avatarUrl,
        coverUrl: editForm.coverUrl,
        bio: editForm.bio,
      };
      localStorage.setItem("user", JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);

      setIsEditOpen(false);
    } catch (err) {
      setEditError(
        t("profile.updateError", {
          defaultValue: "Lỗi cập nhật: " + (err.message || "unknown"),
        }),
      );
    } finally {
      setEditSaving(false);
    }
  };

  // ──────────────────────────────────────────────────────
  // Loading State
  // ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col w-full pb-20 md:pb-0 overflow-y-auto">
        {/* Cover skeleton */}
        <div className="h-48 md:h-56 bg-gradient-to-r from-slate-200 to-slate-100 dark:from-slate-700 dark:to-slate-600 animate-pulse"></div>

        {/* Profile content skeleton */}
        <div className="px-4 md:px-6 relative flex-1">
          {/* Avatar skeleton */}
          <div className="w-32 h-32 rounded-full bg-slate-200/70 dark:bg-slate-600/70 border-4 border-white/60 dark:border-white/10 -mt-16 md:-mt-20 animate-pulse backdrop-blur-sm"></div>

          {/* Info skeleton */}
          <div className="mt-8 space-y-3">
            <div className="h-6 w-48 bg-gradient-to-r from-slate-200/80 to-slate-100/60 dark:from-slate-600/80 dark:to-slate-700/60 rounded-lg animate-pulse backdrop-blur-sm"></div>
            <div className="h-4 w-32 bg-gradient-to-r from-slate-200/60 to-slate-100/50 dark:from-slate-600/60 dark:to-slate-700/50 rounded animate-pulse backdrop-blur-sm"></div>
          </div>
        </div>
      </div>
    );
  }

  // ──────────────────────────────────────────────────────
  // Error State
  // ──────────────────────────────────────────────────────
  if (error || !profile) {
    return (
      <div className="flex flex-col w-full pb-20 md:pb-0 overflow-y-auto items-center justify-center min-h-[70vh]">
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/30 dark:border-white/10 rounded-3xl shadow-lg shadow-black/5 p-8 flex flex-col items-center gap-4 max-w-sm m-4">
          <AlertCircle size={48} className="text-red-500 dark:text-red-400" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white text-center">
            {t("post.notFound", { defaultValue: "Not Found" })}
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm text-center">
            {error ||
              `${t("post.notFound", { defaultValue: "Not Found" })}. @${username} ${t("profile.noBio", { defaultValue: "không tồn tại" })}.`}
          </p>
          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full hover:shadow-lg hover:shadow-indigo-500/50 transition-all font-medium text-sm mt-2"
          >
            {t("post.backToHome", { defaultValue: "Back to Home" })}
          </button>
        </div>
      </div>
    );
  }

  const isSelf = Boolean(
    profile.isSelf || (currentUser && currentUser.id === profile.id),
  );
  const isFollowing = Boolean(profile.isFollowing);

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
              <button
                onClick={() => navigate(-1)}
                className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-900 dark:text-white"
                title={t("common.back", { defaultValue: "Back" })}
              >
                <ChevronLeft size={20} />
              </button>
              <div className="flex-1">
                <h1 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
                  {profile.displayName || profile.username}
                </h1>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {profile.postsCount ?? (profile.posts?.length || 0)}{" "}
                  {t("post.posts", { defaultValue: "Posts" })}
                </p>
              </div>
            </div>
            {/* ─── COVER BANNER CARD ─── */}
            <div className="mt-4 rounded-3xl overflow-hidden relative h-48 md:h-56 bg-gray-200 dark:bg-gray-800 select-none shadow-md">
              {profile.coverUrl ? (
                <img
                  src={profile.coverUrl}
                  alt="Cover"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-indigo-100 dark:from-indigo-900/30 via-purple-50 dark:via-purple-900/20 to-pink-50 dark:to-pink-900/10 flex items-center justify-center">
                  <Camera
                    className="text-gray-300 dark:text-gray-700"
                    size={64}
                  />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent pointer-events-none"></div>
            </div>

            {/* ─── PROFILE INFO CARD ─── */}
            <div className="mt-4 rounded-3xl bg-white/40 dark:bg-white/5 backdrop-blur-sm border border-white/30 dark:border-white/10 p-4 md:p-6 shadow-md">
              {/* Avatar & Action Buttons Row */}
              <div className="flex items-end justify-between -mt-20 md:-mt-24 mb-4">
                <div className="relative group">
                  {profile.avatarUrl || profile.avatar ? (
                    <img
                      src={profile.avatarUrl || profile.avatar}
                      alt={profile.displayName || profile.username}
                      className="w-28 h-28 md:w-32 md:h-32 rounded-full object-cover border-4 border-white/70 dark:border-white/20 shadow-lg shadow-black/20 bg-gray-100 dark:bg-gray-800"
                    />
                  ) : (
                    <div className="w-28 h-28 md:w-32 md:h-32 rounded-full border-4 border-white/70 dark:border-white/20 shadow-lg shadow-black/20 bg-gradient-to-br from-indigo-500 to-purple-500 overflow-hidden">
                      {getInitialAvatar(profile.displayName, profile.username)}
                    </div>
                  )}
                  {isSelf && (
                    <button
                      type="button"
                      onClick={() => setIsEditOpen(true)}
                      className="absolute bottom-1 right-1 p-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full shadow-lg hover:shadow-xl hover:shadow-indigo-500/50 transition-all hover:scale-110 active:scale-95 flex items-center justify-center cursor-pointer"
                      title={t("profile.changeAvatar", {
                        defaultValue: "Change avatar",
                      })}
                    >
                      <Camera size={18} />
                    </button>
                  )}
                </div>

                {/* Action Buttons - Only show if not viewing own profile */}
                <div className="flex items-center gap-2">
                  {isSelf ? (
                    <button
                      onClick={() => setIsEditOpen(true)}
                      className="px-5 py-2 rounded-full bg-white/60 dark:bg-white/10 backdrop-blur-sm border border-white/40 dark:border-white/20 font-semibold text-gray-900 dark:text-white text-sm hover:bg-white/80 dark:hover:bg-white/20 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
                    >
                      <Pencil size={18} />
                      <span>
                        {t("profile.editProfile", {
                          defaultValue: "Edit Profile",
                        })}
                      </span>
                    </button>
                  ) : (
                    <>
                      {/* Follow Button */}
                      <button
                        onClick={handleToggleFollowProfile}
                        disabled={actionLoadingId === profile.id}
                        className={`px-6 py-2 rounded-full font-bold text-sm transition-all flex items-center gap-1.5 active:scale-95 shadow-sm ${
                          isFollowing
                            ? "bg-white/60 dark:bg-white/10 backdrop-blur-sm border border-white/40 dark:border-white/20 text-gray-900 dark:text-white hover:border-red-400 dark:hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                            : "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:shadow-lg hover:shadow-indigo-500/50"
                        }`}
                      >
                        {actionLoadingId === profile.id ? (
                          <Loader2 size={18} className="animate-spin" />
                        ) : isFollowing ? (
                          <>
                            <Check size={18} />
                            <span>
                              {t("profile.following", {
                                defaultValue: "Following",
                              })}
                            </span>
                          </>
                        ) : (
                          <>
                            <Plus size={18} />
                            <span>
                              {t("profile.follow", { defaultValue: "Follow" })}
                            </span>
                          </>
                        )}
                      </button>

                      {/* Message Button */}
                      {isFollowing && (
                        <button
                          onClick={handleSendMessage}
                          disabled={messageSending}
                          className="px-6 py-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-bold text-sm hover:shadow-lg hover:shadow-indigo-500/50 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm disabled:opacity-50"
                          title={t("profile.message", {
                            defaultValue: "Message",
                          })}
                        >
                          {messageSending ? (
                            <Loader2 size={18} className="animate-spin" />
                          ) : (
                            <>
                              <MessageCircle size={18} />
                              <span>
                                {t("profile.message", {
                                  defaultValue: "Message",
                                })}
                              </span>
                            </>
                          )}
                        </button>
                      )}

                      {/* Menu Button */}
                      <div className="relative">
                        <button
                          onClick={() => setShowMenuOptions(!showMenuOptions)}
                          className="p-2 rounded-full border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-all"
                          title={t("common.more", { defaultValue: "More" })}
                        >
                          <MoreVertical size={20} />
                        </button>

                        {showMenuOptions && (
                          <div className="absolute right-0 top-full mt-2 bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-white/30 dark:border-white/10 rounded-2xl shadow-xl z-50">
                            <button
                              onClick={handleToggleBlock}
                              className="w-full px-4 py-2.5 text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 flex items-center gap-2.5 text-sm rounded-lg transition-colors first:rounded-t-lg last:rounded-b-lg"
                            >
                              <AlertCircle size={18} />
                              <span>
                                {isBlocked
                                  ? t("profile.unblock", {
                                      defaultValue: "Unblock",
                                    })
                                  : t("profile.block", {
                                      defaultValue: "Block user",
                                    })}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* User Details */}
              <div className="space-y-3">
                <div>
                  <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 dark:text-white leading-tight">
                    {profile.displayName || profile.username}
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">
                    @{profile.username}
                  </p>
                </div>

                {/* Bio */}
                {profile.bio ? (
                  <p className="text-gray-800 dark:text-gray-200 text-base whitespace-pre-wrap leading-relaxed">
                    {profile.bio}
                  </p>
                ) : (
                  <p className="text-gray-500 dark:text-gray-400 text-sm italic">
                    {t("profile.noBio", { defaultValue: "No bio yet" })}
                  </p>
                )}

                {/* Joined date */}
                <div className="flex flex-wrap items-center gap-4 text-gray-600 dark:text-gray-400 text-sm pt-1">
                  <div className="flex items-center gap-1.5">
                    <Calendar size={16} />
                    <span>
                      {t("profile.joinedIn", { defaultValue: "Joined in" })}{" "}
                      {profile.createdAt
                        ? new Date(profile.createdAt).toLocaleDateString(
                            "vi-VN",
                            {
                              month: "long",
                              year: "numeric",
                            },
                          )
                        : t("profile.recently", { defaultValue: "recently" })}
                    </span>
                  </div>
                </div>

                {/* Stats Row */}
                <div className="flex items-center gap-6 pt-1 text-sm">
                  <button
                    onClick={() => setModalType("following")}
                    className="hover:underline flex items-center gap-1 group text-left transition-colors"
                  >
                    <strong className="font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      {profile.followingCount ?? 0}
                    </strong>
                    <span className="text-gray-600 dark:text-gray-400">
                      {t("profile.following", { defaultValue: "Following" })}
                    </span>
                  </button>
                  <button
                    onClick={() => setModalType("followers")}
                    className="hover:underline flex items-center gap-1 group text-left transition-colors"
                  >
                    <strong className="font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      {profile.followersCount ?? 0}
                    </strong>
                    <span className="text-gray-600 dark:text-gray-400">
                      {t("profile.followers", { defaultValue: "Followers" })}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* ─── TAB NAVIGATION CARD ─── */}
            <div className="mt-4 rounded-3xl bg-white/40 dark:bg-white/5 backdrop-blur-sm border border-white/30 dark:border-white/10 shadow-md sticky top-0 z-20">
              <div
                className="flex border-b border-white/20 dark:border-white/10 overflow-x-auto scrollbar-none"
                style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
              >
                <button
                  onClick={() => setActiveTab("posts")}
                  className={`flex-1 py-3.5 text-center text-sm font-semibold transition-all relative truncate min-w-max px-4 ${
                    activeTab === "posts"
                      ? "text-indigo-600 dark:text-indigo-400 font-bold"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                  }`}
                >
                  <span>{t("post.posts", { defaultValue: "Posts" })}</span>
                  {activeTab === "posts" && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full"></div>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab("reposts")}
                  className={`flex-1 py-3.5 text-center text-sm font-semibold transition-all relative truncate min-w-max px-4 ${
                    activeTab === "reposts"
                      ? "text-indigo-600 dark:text-indigo-400 font-bold"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                  }`}
                >
                  <span>{t("post.reposts", { defaultValue: "Reposts" })}</span>
                  {activeTab === "reposts" && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full"></div>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab("liked")}
                  className={`flex-1 py-3.5 text-center text-sm font-semibold transition-all relative truncate min-w-max px-4 ${
                    activeTab === "liked"
                      ? "text-indigo-600 dark:text-indigo-400 font-bold"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                  }`}
                >
                  <span>{t("post.liked", { defaultValue: "Liked" })}</span>
                  {activeTab === "liked" && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full"></div>
                  )}
                </button>

                {isSelf && (
                  <button
                    onClick={() => setActiveTab("bookmarks")}
                    className={`flex-1 py-3.5 text-center text-sm font-semibold transition-all relative truncate min-w-max px-4 ${
                      activeTab === "bookmarks"
                        ? "text-indigo-600 dark:text-indigo-400 font-bold"
                        : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    }`}
                  >
                    <span>
                      {t("post.bookmarks", { defaultValue: "Bookmarks" })}
                    </span>
                    {activeTab === "bookmarks" && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full"></div>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* ─── TAB CONTENT ─── */}
            <div className="mt-4 mb-4 rounded-3xl bg-white/40 dark:bg-white/5 backdrop-blur-sm border border-white/30 dark:border-white/10 shadow-md overflow-hidden">
              {!profile ? (
                <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                  <p className="text-sm">
                    {t("common.loading", { defaultValue: "Đang tải..." })}
                  </p>
                </div>
              ) : (
                <>
                  {/* TAB: POSTS */}
                  {activeTab === "posts" && (
                    <div>
                      {postsLoading && posts.length === 0 ? (
                        <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                          <p className="text-sm">
                            {t("common.loading", {
                              defaultValue: "Đang tải...",
                            })}
                          </p>
                        </div>
                      ) : posts.length > 0 ? (
                        <>
                          <div className="space-y-4 p-4">
                            {posts
                              .filter((p) => p)
                              .map((post) => (
                                <div
                                  key={post.id}
                                  className="rounded-3xl bg-white/40 dark:bg-white/5 backdrop-blur-sm border border-white/30 dark:border-white/10 shadow-md overflow-hidden"
                                >
                                  <PostCard
                                    post={{
                                      ...post,
                                      author:
                                        post.author ||
                                        (profile
                                          ? {
                                              id: profile.id,
                                              username: profile.username,
                                              displayName: profile.displayName,
                                              avatarUrl:
                                                profile.avatarUrl ||
                                                profile.avatar,
                                            }
                                          : {
                                              id: "unknown",
                                              username: "unknown",
                                              displayName: "Unknown User",
                                              avatarUrl:
                                                profile.avatarUrl ||
                                                profile.avatar ||
                                                "",
                                            }),
                                      createdAt: post.createdAt
                                        ? new Date(
                                            post.createdAt,
                                          ).toLocaleDateString("vi-VN", {
                                            day: "numeric",
                                            month: "short",
                                          })
                                        : "Vừa xong",
                                    }}
                                    onLike={() => {}}
                                    onBookmark={() => {}}
                                  />
                                </div>
                              ))}
                          </div>

                          {postsHasMore && (
                            <div className="p-6 text-center">
                              <button
                                onClick={() => fetchPosts(postsPage + 1)}
                                disabled={postsLoading}
                                className="px-6 py-2 rounded-full bg-white/60 dark:bg-white/10 backdrop-blur-sm border border-white/40 dark:border-white/20 font-semibold text-gray-900 dark:text-white text-sm hover:bg-white/80 dark:hover:bg-white/20 transition-all flex items-center gap-2 mx-auto disabled:opacity-50"
                              >
                                {postsLoading ? (
                                  <>
                                    <Loader2
                                      size={16}
                                      className="animate-spin"
                                    />
                                    <span>
                                      {t("common.loading", {
                                        defaultValue: "Đang tải...",
                                      })}
                                    </span>
                                  </>
                                ) : (
                                  <span>
                                    {t("post.loadMore", {
                                      defaultValue: "Xem thêm bài viết",
                                    })}
                                  </span>
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="py-16 text-center px-4 bg-white/30 dark:bg-white/5 rounded-2xl m-4">
                          <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                            <MessageCircle size={30} />
                          </div>
                          <h3 className="text-base font-bold text-gray-900 dark:text-white">
                            {t("post.noPosts", {
                              defaultValue: "Chưa có bài viết nào",
                            })}
                          </h3>
                          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                            {isSelf
                              ? t("post.noPostsOwnMsg", {
                                  defaultValue:
                                    "Bạn chưa đăng bài viết nào. Hãy chia sẻ suy nghĩ đầu tiên của bạn!",
                                })
                              : t("post.noPostsOtherMsg", {
                                  defaultValue:
                                    "Người dùng @${profile.username} chưa đăng bài viết nào.",
                                })}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB: REPOSTS */}
                  {activeTab === "reposts" && (
                    <div>
                      {repostsLoading ? (
                        <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                          <p className="text-sm">
                            {t("common.loading", {
                              defaultValue: "Đang tải...",
                            })}
                          </p>
                        </div>
                      ) : reposts && reposts.length > 0 ? (
                        <div className="space-y-4 p-4">
                          {reposts
                            .filter((p) => p)
                            .map((post) => (
                              <div
                                key={post.id}
                                className="rounded-3xl bg-white/40 dark:bg-white/5 backdrop-blur-sm border border-white/30 dark:border-white/10 shadow-md overflow-hidden"
                              >
                                <PostCard
                                  post={{
                                    ...post,
                                    createdAt: post.createdAt
                                      ? new Date(
                                          post.createdAt,
                                        ).toLocaleDateString("vi-VN", {
                                          day: "numeric",
                                          month: "short",
                                        })
                                      : "Vừa xong",
                                  }}
                                  onLike={() => {}}
                                  onBookmark={() => {}}
                                />
                              </div>
                            ))}
                        </div>
                      ) : (
                        <div className="py-16 text-center px-4 bg-white/30 dark:bg-white/5 rounded-2xl m-4">
                          <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                            <Share2 size={30} />
                          </div>
                          <h3 className="text-base font-bold text-gray-900 dark:text-white">
                            {t("post.noReposts", {
                              defaultValue: "Chưa có bài viết đã chia sẻ",
                            })}
                          </h3>
                          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                            {isSelf
                              ? t("post.noRepostsOwnMsg", {
                                  defaultValue:
                                    "Bạn chưa chia sẻ bài viết nào.",
                                })
                              : t("post.noRepostsOtherMsg", {
                                  defaultValue:
                                    "@${profile.username} chưa chia sẻ bài viết nào.",
                                })}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB: LIKED POSTS */}
                  {activeTab === "liked" && (
                    <div>
                      {likedPostsLoading ? (
                        <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                          <p className="text-sm">
                            {t("common.loading", {
                              defaultValue: "Đang tải...",
                            })}
                          </p>
                        </div>
                      ) : likedPosts && likedPosts.length > 0 ? (
                        <div className="space-y-4 p-4">
                          {likedPosts
                            .filter((p) => p)
                            .map((post) => (
                              <div
                                key={post.id}
                                className="rounded-3xl bg-white/40 dark:bg-white/5 backdrop-blur-sm border border-white/30 dark:border-white/10 shadow-md overflow-hidden"
                              >
                                <PostCard
                                  post={{
                                    ...post,
                                    createdAt: post.createdAt
                                      ? new Date(
                                          post.createdAt,
                                        ).toLocaleDateString("vi-VN", {
                                          day: "numeric",
                                          month: "short",
                                        })
                                      : "Vừa xong",
                                  }}
                                  onLike={() => {}}
                                  onBookmark={() => {}}
                                />
                              </div>
                            ))}
                        </div>
                      ) : (
                        <div className="py-16 text-center px-4 bg-white/30 dark:bg-white/5 rounded-2xl m-4">
                          <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                            <Heart size={30} />
                          </div>
                          <h3 className="text-base font-bold text-gray-900 dark:text-white">
                            {t("post.noLiked", {
                              defaultValue: "Chưa có bài viết đã thích",
                            })}
                          </h3>
                          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                            {isSelf
                              ? t("post.noLikedOwnMsg", {
                                  defaultValue: "Bạn chưa thích bài viết nào.",
                                })
                              : t("post.noLikedOtherMsg", {
                                  defaultValue:
                                    "@${profile.username} chưa thích bài viết nào.",
                                })}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB: BOOKMARKS (Only for own profile) */}
                  {isSelf && activeTab === "bookmarks" && (
                    <div>
                      {bookmarksLoading ? (
                        <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                          <p className="text-sm">
                            {t("common.loading", {
                              defaultValue: "Đang tải...",
                            })}
                          </p>
                        </div>
                      ) : bookmarks && bookmarks.length > 0 ? (
                        <div className="space-y-4 p-4">
                          {bookmarks
                            .filter((b) => b && b.post)
                            .map((bookmark) => (
                              <div
                                key={bookmark.id}
                                className="rounded-3xl bg-white/40 dark:bg-white/5 backdrop-blur-sm border border-white/30 dark:border-white/10 shadow-md overflow-hidden"
                              >
                                <PostCard
                                  post={{
                                    ...bookmark.post,
                                    createdAt: bookmark.post.createdAt
                                      ? new Date(
                                          bookmark.post.createdAt,
                                        ).toLocaleDateString("vi-VN", {
                                          day: "numeric",
                                          month: "short",
                                        })
                                      : "Vừa xong",
                                  }}
                                  onLike={() => {}}
                                  onBookmark={() => {}}
                                />
                              </div>
                            ))}
                        </div>
                      ) : (
                        <div className="py-16 text-center px-4 bg-white/30 dark:bg-white/5 rounded-2xl m-4">
                          <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                            <Bookmark size={30} />
                          </div>
                          <h3 className="text-base font-bold text-gray-900 dark:text-white">
                            {t("post.noBookmarks", {
                              defaultValue: "Chưa có bài viết đã lưu",
                            })}
                          </h3>
                          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                            {t("post.noBookmarksMsg", {
                              defaultValue: "Lưu bài viết để xem lại sau.",
                            })}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ─── FOLLOWERS/FOLLOWING MODAL ─── */}
      {modalType && (
        <div
          className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setModalType(null)}
        >
          <div
            className="bg-white/90 dark:bg-white/10 backdrop-blur-xl border border-white/40 dark:border-white/20 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-white/30 dark:border-white/10 flex items-center justify-between sticky top-0 bg-white/60 dark:bg-white/5 backdrop-blur-md z-10">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {modalType === "followers"
                  ? `${t("profile.followers", { defaultValue: "Người theo dõi" })} (${profile.followersCount ?? 0})`
                  : `${t("profile.following", { defaultValue: "Đang theo dõi" })} (${profile.followingCount ?? 0})`}
              </h3>
              <button
                onClick={() => setModalType(null)}
                className="p-1 rounded-full text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto flex-1">
              {modalType === "followers" ? (
                followersLoading ? (
                  <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                    <p className="text-sm">
                      {t("common.loading", { defaultValue: "Đang tải..." })}
                    </p>
                  </div>
                ) : followers.length > 0 ? (
                  <div>
                    {followers.map((u) => (
                      <UserFollowCard
                        key={u.id}
                        user={u}
                        isCurrentUser={currentUser?.id === u.id || u.isSelf}
                        actionLoading={actionLoadingId === u.id}
                        onToggleFollow={() => handleToggleFollowUserInList(u)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="py-16 text-center px-4 bg-white/30 dark:bg-white/5 rounded-2xl m-4">
                    <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                      <Users size={30} />
                    </div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {t("profile.noFollowers", {
                        defaultValue: "Chưa có người theo dõi",
                      })}
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                      {isSelf
                        ? t("profile.noFollowersOwnMsg", {
                            defaultValue:
                              "Khi có người theo dõi bạn, họ sẽ xuất hiện tại đây.",
                          })
                        : t("profile.noFollowersOtherMsg", {
                            defaultValue:
                              "Chưa có ai theo dõi @${profile.username}.",
                          })}
                    </p>
                  </div>
                )
              ) : followingLoading ? (
                <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                  <p className="text-sm">
                    {t("common.loading", { defaultValue: "Đang tải..." })}
                  </p>
                </div>
              ) : following.length > 0 ? (
                <div>
                  {following.map((u) => (
                    <UserFollowCard
                      key={u.id}
                      user={u}
                      isCurrentUser={currentUser?.id === u.id || u.isSelf}
                      actionLoading={actionLoadingId === u.id}
                      onToggleFollow={() => handleToggleFollowUserInList(u)}
                    />
                  ))}
                </div>
              ) : (
                <div className="py-16 text-center px-4 bg-white/30 dark:bg-white/5 rounded-2xl m-4">
                  <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                    <Users size={30} />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    {t("profile.noFollowing", {
                      defaultValue: "Chưa theo dõi ai",
                    })}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                    {isSelf
                      ? t("profile.noFollowingMsg", {
                          defaultValue:
                            "Bạn chưa theo dõi người dùng nào. Hãy tìm kiếm và kết nối bạn bè!",
                        })
                      : t("profile.noFollowingOtherMsg", {
                          defaultValue:
                            "@${profile.username} chưa theo dõi ai.",
                        })}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── EDIT PROFILE MODAL ─── */}
      {isEditOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white/95 dark:bg-white/10 backdrop-blur-xl border border-white/40 dark:border-white/20 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-white/30 dark:border-white/10 flex items-center justify-between bg-white/60 dark:bg-white/5 backdrop-blur-md">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {t("profile.editProfile", { defaultValue: "Chỉnh sửa hồ sơ" })}
              </h3>
              <button
                onClick={() => setIsEditOpen(false)}
                className="p-1 rounded-full text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <form
              onSubmit={handleSaveProfile}
              className="p-6 overflow-y-auto space-y-4"
            >
              {editError && (
                <div className="p-3 rounded-2xl bg-red-100/60 dark:bg-red-900/30 backdrop-blur-sm border border-red-200/50 dark:border-red-800/50 text-red-900 dark:text-red-200 text-sm flex items-center gap-2">
                  <AlertCircle size={18} />
                  <span>{editError}</span>
                </div>
              )}

              {/* Display Name */}
              <div>
                <label className="block text-sm font-semibold text-gray-900 dark:text-white mb-1">
                  {t("profile.displayName", { defaultValue: "Tên hiển thị" })}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={editForm.displayName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, displayName: e.target.value })
                  }
                  placeholder={t("profile.enterDisplayName", {
                    defaultValue: "Nhập tên hiển thị của bạn...",
                  })}
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-300/50 dark:border-white/20 bg-white/70 dark:bg-white/10 backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-600/50 dark:focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-600/30 dark:focus:ring-indigo-400/30 outline-none transition-colors"
                />
              </div>

              {/* Bio */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-semibold text-gray-900 dark:text-white">
                    {t("profile.bio", { defaultValue: "Tiểu sử (Bio)" })}
                  </label>
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {editForm.bio.length}/500
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={editForm.bio}
                  onChange={(e) =>
                    setEditForm({ ...editForm, bio: e.target.value })
                  }
                  placeholder={t("profile.bioPlaceholder", {
                    defaultValue: "Giới thiệu đôi nét về bản thân bạn...",
                  })}
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-300/50 dark:border-white/20 bg-white/70 dark:bg-white/10 backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-600/50 dark:focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-600/30 dark:focus:ring-indigo-400/30 outline-none transition-colors resize-none"
                />
              </div>

              {/* Avatar Upload */}
              <div>
                <label className="block text-sm font-semibold text-gray-900 dark:text-white mb-2">
                  {t("profile.avatar", { defaultValue: "Ảnh đại diện" })}
                </label>

                <input
                  type="file"
                  ref={avatarFileInputRef}
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />

                <div className="p-3.5 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm border border-gray-300/50 dark:border-white/20 flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-indigo-600/30 flex-shrink-0 bg-white/60 dark:bg-white/10 flex items-center justify-center shadow-sm">
                    {editForm.avatarUrl ? (
                      <img
                        src={editForm.avatarUrl}
                        alt="Avatar preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    ) : (
                      <div>
                        {getInitialAvatar(
                          editForm.displayName || "U",
                          editForm.displayName || "",
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => avatarFileInputRef.current?.click()}
                        className="px-4 py-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white dark:text-white hover:shadow-lg hover:shadow-indigo-500/50 text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
                      >
                        <Camera size={18} />
                        <span>
                          {t("profile.uploadAvatar", {
                            defaultValue: "Tải ảnh từ máy",
                          })}
                        </span>
                      </button>

                      {editForm.avatarUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditForm((prev) => ({ ...prev, avatarUrl: "" }))
                          }
                          className="px-3 py-1.5 rounded-full border border-gray-400/50 dark:border-white/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-xs font-semibold transition-colors"
                        >
                          {t("common.delete", { defaultValue: "Xóa ảnh" })}
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1.5 truncate">
                      {t("profile.imageFormat", {
                        defaultValue: "Chọn file JPG, PNG, WebP từ máy tính",
                      })}
                    </p>
                  </div>
                </div>

                <div className="mt-2">
                  <input
                    type="url"
                    value={editForm.avatarUrl}
                    onChange={(e) =>
                      setEditForm({ ...editForm, avatarUrl: e.target.value })
                    }
                    placeholder={t("profile.avatarUrlPlaceholder", {
                      defaultValue: "Hoặc dán URL ảnh đại diện...",
                    })}
                    className="w-full px-4 py-2.5 rounded-2xl border border-gray-300/50 dark:border-white/20 bg-white/70 dark:bg-white/10 backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-600/50 dark:focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-600/30 dark:focus:ring-indigo-400/30 outline-none transition-colors text-xs"
                  />
                </div>
              </div>

              {/* Cover Upload */}
              <div>
                <label className="block text-sm font-semibold text-gray-900 dark:text-white mb-2">
                  {t("profile.cover", { defaultValue: "Ảnh bìa (Cover)" })}
                </label>

                <input
                  type="file"
                  ref={coverFileInputRef}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleCoverFileChange}
                  className="hidden"
                />

                <div className="p-3.5 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm border border-gray-300/50 dark:border-white/20 space-y-3">
                  <div className="relative h-24 w-full rounded-2xl overflow-hidden border border-gray-300/50 dark:border-white/20 bg-gradient-to-br from-indigo-100/50 dark:from-indigo-900/20 to-purple-100/50 dark:to-purple-900/20 flex items-center justify-center">
                    {editForm.coverUrl ? (
                      <img
                        src={editForm.coverUrl}
                        alt="Cover preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    ) : (
                      <Camera size={30} />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => coverFileInputRef.current?.click()}
                      className="px-4 py-1.5 rounded-full bg-indigo-100/60 dark:bg-indigo-900/30 backdrop-blur-sm border border-indigo-300/50 dark:border-indigo-700/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-200/60 dark:hover:bg-indigo-900/50 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <Camera size={18} />
                      <span>
                        {t("profile.uploadCover", {
                          defaultValue: "Tải ảnh bìa từ máy",
                        })}
                      </span>
                    </button>

                    {editForm.coverUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditForm((prev) => ({ ...prev, coverUrl: "" }))
                        }
                        className="px-3 py-1.5 rounded-full border border-gray-400/50 dark:border-white/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-xs font-semibold transition-colors"
                      >
                        {t("common.delete", { defaultValue: "Xóa ảnh bìa" })}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2">
                  <input
                    type="url"
                    value={editForm.coverUrl}
                    onChange={(e) =>
                      setEditForm({ ...editForm, coverUrl: e.target.value })
                    }
                    placeholder={t("profile.coverUrlPlaceholder", {
                      defaultValue: "Hoặc dán URL ảnh bìa...",
                    })}
                    className="w-full px-4 py-2.5 rounded-2xl border border-gray-300/50 dark:border-white/20 bg-white/70 dark:bg-white/10 backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-600/50 dark:focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-600/30 dark:focus:ring-indigo-400/30 outline-none transition-colors text-xs"
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/20 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  disabled={editSaving}
                  className="px-5 py-2 rounded-full border border-gray-400/50 dark:border-white/30 font-semibold text-gray-900 dark:text-white text-sm hover:bg-gray-100/50 dark:hover:bg-white/10 transition-colors"
                >
                  {t("common.cancel", { defaultValue: "Hủy" })}
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-6 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold text-sm hover:shadow-lg hover:shadow-indigo-500/50 shadow-md flex items-center gap-2 disabled:opacity-50 transition-all"
                >
                  {editSaving ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>
                        {t("common.saving", { defaultValue: "Đang lưu..." })}
                      </span>
                    </>
                  ) : (
                    <span>
                      {t("common.save", { defaultValue: "Lưu thay đổi" })}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────
// UserFollowCard Component
// ──────────────────────────────────────────────────────
function UserFollowCard({
  user,
  isCurrentUser,
  actionLoading,
  onToggleFollow,
}) {
  return (
    <div className="p-4 hover:bg-white/40 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-4 backdrop-blur-sm">
      <Link
        to={`/profile/${user.username}`}
        className="flex items-center gap-3 flex-1 min-w-0 group"
      >
        <img
          src={user.avatarUrl || user.avatar || ""}
          alt={user.displayName || user.username}
          className="w-12 h-12 rounded-full object-cover border-2 border-white/30 dark:border-white/20 flex-shrink-0 shadow-sm"
        />
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
            {user.displayName || user.username}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400 truncate">
            @{user.username}
          </p>
          {user.bio && (
            <p className="text-sm text-gray-700 dark:text-gray-300 truncate mt-0.5">
              {user.bio}
            </p>
          )}
        </div>
      </Link>

      {!isCurrentUser && (
        <button
          onClick={onToggleFollow}
          disabled={actionLoading}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1 active:scale-95 flex-shrink-0 ${
            user.isFollowing
              ? "bg-white/60 dark:bg-white/10 backdrop-blur-sm border border-white/40 dark:border-white/20 text-gray-900 dark:text-white hover:border-red-400 dark:hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
              : "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:shadow-lg hover:shadow-indigo-500/50"
          }`}
        >
          {actionLoading ? (
            <Loader2 size={14} className="animate-spin" />
          ) : user.isFollowing ? (
            "Đang theo dõi"
          ) : (
            "Theo dõi"
          )}
        </button>
      )}
    </div>
  );
}
