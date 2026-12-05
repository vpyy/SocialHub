import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  ChevronLeft, MessageCircle, MoreVertical, Camera, AlertCircle, Loader2 
} from "lucide-react";
import PostCard from "../components/PostCard";
import userService from "../services/userService";
import postService from "../services/postService";
import chatService from "../services/chatService";
import blockService from "../services/blockService";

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

  // Tabs state: 'posts' | 'reposts' | 'liked'
  const [activeTab, setActiveTab] = useState("posts");

  // Modal state for followers/following
  const [modalType, setModalType] = useState(null);

  // Posts tab: infinite scroll pagination
  const [posts, setPosts] = useState([]);
  const [postsPage, setPostsPage] = useState(0);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postsHasMore, setPostsHasMore] = useState(true);

  // Reposts & Liked Posts
  const [reposts, setReposts] = useState([]);
  const [repostsLoading, setRepostsLoading] = useState(false);
  const [repostsLoaded, setRepostsLoaded] = useState(false);

  const [likedPosts, setLikedPosts] = useState([]);
  const [likedPostsLoading, setLikedPostsLoading] = useState(false);
  const [likedPostsLoaded, setLikedPostsLoaded] = useState(false);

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
  // Media Upload Handlers (using /api/media/upload via postService)
  // ──────────────────────────────────────────────────────
  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setEditError("Vui lòng chọn một tệp hình ảnh hợp lệ");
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
        setEditError("Upload thất bại, vui lòng thử lại");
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
      setEditError("Vui lòng chọn một tệp hình ảnh hợp lệ");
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
        setEditError("Upload thất bại, vui lòng thử lại");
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
  // Fetch Profile by username using userService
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
    setReposts([]);
    setLikedPosts([]);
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
            setError(t('profile.blocked') || 'Người dùng không tìm thấy');
            setProfile(null);
            setLoading(false);
            return;
          }
        } catch (blockErr) {
          // If block check fails, continue anyway (profile still accessible)
          console.warn('Block check failed:', blockErr);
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
      setError(t('post.notFound'));
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [username, t, currentUser]);

  useEffect(() => {
    fetchProfile();
    setActiveTab("posts");
  }, [fetchProfile]);

  // ──────────────────────────────────────────────────────
  // Fetch Posts using postService.getUserPosts with pagination
  // ──────────────────────────────────────────────────────
  const fetchPosts = useCallback(async (pageNum = 0) => {
    if (!profile?.id) return;
    
    if (pageNum === 0) {
      setPostsLoading(true);
    }

    try {
      const response = await postService.getUserPosts(profile.id, pageNum, 10);
      const data = response?.data || response;
      const content = data?.content || [];

      if (pageNum === 0) {
        setPosts(content);
      } else {
        setPosts((prev) => [...prev, ...content]);
      }

      setPostsHasMore(data ? !data.last : false);
      setPostsPage(pageNum);
    } catch (err) {
      console.error("Error fetching posts:", err);
    } finally {
      setPostsLoading(false);
    }
  }, [profile?.id]);

  // Auto-fetch posts when activeTab is "posts"
  useEffect(() => {
    if (activeTab === "posts" && posts.length === 0 && profile?.id) {
      fetchPosts(0);
    }
  }, [activeTab, posts.length, profile?.id, fetchPosts]);

  // ──────────────────────────────────────────────────────
  // Fetch Followers & Following for Modal using userService
  // ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!profile?.id) return;

    if (modalType === "followers" && !followersLoaded) {
      setFollowersLoading(true);
      userService.getFollowers(profile.id)
        .then((data) => {
          setFollowers(Array.isArray(data) ? data : []);
          setFollowersLoaded(true);
        })
        .catch((err) => console.error("Failed to load followers:", err))
        .finally(() => setFollowersLoading(false));
    }

    if (modalType === "following" && !followingLoaded) {
      setFollowingLoading(true);
      userService.getFollowing(profile.id)
        .then((data) => {
          setFollowing(Array.isArray(data) ? data : []);
          setFollowingLoaded(true);
        })
        .catch((err) => console.error("Failed to load following:", err))
        .finally(() => setFollowingLoading(false));
    }
  }, [modalType, profile?.id, followersLoaded, followingLoaded]);

  // ──────────────────────────────────────────────────────
  // Fetch Reposts & Liked Posts
  // ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!profile?.id) return;

    if (activeTab === "reposts" && !repostsLoaded) {
      setRepostsLoading(true);
      fetch(`/posts/user/${profile.id}/reposts`)
        .then((res) => res.json())
        .then((data) => {
          setReposts(Array.isArray(data) ? data : []);
          setRepostsLoaded(true);
        })
        .catch((err) => console.error("Failed to load reposts:", err))
        .finally(() => setRepostsLoading(false));
    }

    if (activeTab === "liked" && !likedPostsLoaded) {
      setLikedPostsLoading(true);
      fetch(`/posts/user/${profile.id}/liked-posts`)
        .then((res) => res.json())
        .then((data) => {
          setLikedPosts(Array.isArray(data) ? data : []);
          setLikedPostsLoaded(true);
        })
        .catch((err) => console.error("Failed to load liked posts:", err))
        .finally(() => setLikedPostsLoading(false));
    }
  }, [activeTab, profile?.id, repostsLoaded, likedPostsLoaded]);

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
      const res = await fetch(`/users/${profile.id}/follow`, { method: "POST" });
      const data = await res.json();

      if (res.ok && data.success) {
        const isNowFollowing = data.data.following;
        setProfile((prev) => ({
          ...prev,
          isFollowing: isNowFollowing,
          followersCount: data.data.followersCount ?? prev.followersCount,
        }));

        if (followersLoaded) setFollowersLoaded(false);
      } else {
        alert(data.message || "Không thể thực hiện thao tác follow");
      }
    } catch (err) {
      console.error("Follow toggle error:", err);
      alert("Lỗi kết nối");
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
      const res = await fetch(`/users/${targetUser.id}/follow`, { method: "POST" });
      const data = await res.json();

      if (res.ok && data.success) {
        const isNowFollowing = data.data.following;

        setFollowers((prev) =>
          prev.map((u) =>
            u.id === targetUser.id ? { ...u, isFollowing: isNowFollowing } : u,
          ),
        );

        setFollowing((prev) =>
          prev.map((u) =>
            u.id === targetUser.id ? { ...u, isFollowing: isNowFollowing } : u,
          ),
        );
      }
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
      alert("Không thể bắt đầu cuộc trò chuyện");
    } finally {
      setMessageSending(false);
    }
  };

  // ──────────────────────────────────────────────────────
  // Block/Unblock (FIX: use blockService instead of hardcoded fetch)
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
      alert(isBlocked ? "Đã bỏ chặn người dùng" : "Đã chặn người dùng");
    } catch (err) {
      console.error("Block toggle error:", err);
      alert("Lỗi kết nối");
    }
  };

  // ──────────────────────────────────────────────────────
  // Save Profile (with avatar/cover upload via userService)
  // ──────────────────────────────────────────────────────
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!token || uploadingMedia) return;

    setEditSaving(true);
    setEditError("");

    try {
      // Update profile with new URLs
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
      setEditError("Lỗi cập nhật: " + (err.message || "unknown"));
    } finally {
      setEditSaving(false);
    }
  };

  // ──────────────────────────────────────────────────────
  // Loading State (Glass Skeleton)
  // ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <section className="flex-1 w-full max-w-5xl mx-auto border-x border-white/20 dark:border-white/5 min-h-screen pb-20">
        {/* Cover skeleton */}
        <div className="h-48 md:h-56 bg-gradient-to-r from-slate-200 to-slate-100 dark:from-slate-700 dark:to-slate-600 animate-pulse"></div>
        
        {/* Profile content skeleton with glass effect */}
        <div className="px-6 relative">
          {/* Avatar skeleton */}
          <div className="w-32 h-32 rounded-full bg-slate-200/70 dark:bg-slate-600/70 border-4 border-white/60 dark:border-white/10 -mt-16 md:-mt-20 animate-pulse backdrop-blur-sm"></div>
          
          {/* Info skeleton */}
          <div className="mt-8 space-y-3">
            <div className="h-6 w-48 bg-gradient-to-r from-slate-200/80 to-slate-100/60 dark:from-slate-600/80 dark:to-slate-700/60 rounded-lg animate-pulse backdrop-blur-sm"></div>
            <div className="h-4 w-32 bg-gradient-to-r from-slate-200/60 to-slate-100/50 dark:from-slate-600/60 dark:to-slate-700/50 rounded animate-pulse backdrop-blur-sm"></div>
          </div>
        </div>
      </section>
    );
  }

  // ──────────────────────────────────────────────────────
  // Error State (Glass Card with Icon)
  // ──────────────────────────────────────────────────────
  if (error || !profile) {
    return (
      <section className="flex-1 w-full max-w-5xl mx-auto border-x border-white/20 dark:border-white/5 min-h-screen p-6 md:p-8 flex flex-col items-center justify-center">
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-white/30 dark:border-white/10 rounded-3xl shadow-lg shadow-black/5 p-8 flex flex-col items-center gap-4 max-w-sm">
          <AlertCircle size={48} className="text-red-500 dark:text-red-400" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white text-center">
            {t('post.notFound')}
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm text-center">
            {error || `Tài khoản @${username} không tồn tại.`}
          </p>
          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full hover:shadow-lg hover:shadow-indigo-500/50 transition-all font-medium text-sm mt-2"
          >
            {t('post.backToHome')}
          </button>
        </div>
      </section>
    );
  }

  const isSelf = Boolean(profile.isSelf);
  const isFollowing = Boolean(profile.isFollowing);

  return (
    <section className="flex-1 w-full max-w-5xl mx-auto border-x border-gray-200 dark:border-gray-800 min-h-screen pb-20 flex flex-col bg-white dark:bg-gray-950">
      {/* ─── STICKY HEADER (Glass Backdrop) ─── */}
      <div className="sticky top-0 z-20 bg-white/70 dark:bg-gray-900/70 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800/50 px-4 md:px-6 py-2.5 flex items-center gap-4 shadow-sm">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-900 dark:text-white"
          title="Quay lại"
        >
          <ChevronLeft size={20} />
        </button>
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
            {profile.displayName || profile.username}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {profile.postsCount ?? (profile.posts?.length || 0)} bài viết
          </p>
        </div>
      </div>

      {/* ─── COVER BANNER WITH OVERLAY GRADIENT ─── */}
      <div className="relative h-48 md:h-56 bg-gray-200 dark:bg-gray-800 overflow-hidden select-none group">
        {profile.coverUrl ? (
          <img
            src={profile.coverUrl}
            alt="Cover"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-indigo-100 dark:from-indigo-900/30 via-purple-50 dark:via-purple-900/20 to-pink-50 dark:to-pink-900/10 flex items-center justify-center">
            <Camera className="text-gray-300 dark:text-gray-700" size={64} />
          </div>
        )}
        {/* Overlay gradient on top of cover */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent pointer-events-none"></div>
      </div>

      {/* ─── PROFILE INFO SECTION ─── */}
      <div className="px-4 md:px-6 relative pb-4 border-b border-gray-200/50 dark:border-gray-800/50">
        {/* Avatar & Action Button Row */}
        <div className="flex items-end justify-between -mt-16 md:-mt-20 mb-4">
          <div className="relative group">
            {/* Avatar with glass border glow */}
            <img
              src={
                profile.avatarUrl ||
                "https://via.placeholder.com/120?text=Avatar"
              }
              alt={profile.displayName || profile.username}
              className="w-28 h-28 md:w-32 md:h-32 rounded-full object-cover border-4 border-white/70 dark:border-white/20 shadow-lg shadow-black/20 bg-gray-100 dark:bg-gray-800 backdrop-blur-sm"
            />
            {isSelf && (
              <button
                type="button"
                onClick={() => setIsEditOpen(true)}
                className="absolute bottom-1 right-1 p-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full shadow-lg hover:shadow-xl hover:shadow-indigo-500/50 transition-all hover:scale-110 active:scale-95 flex items-center justify-center cursor-pointer"
                title="Thay đổi ảnh đại diện"
              >
                <Camera size={18} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isSelf ? (
              <button
                onClick={() => setIsEditOpen(true)}
                className="px-5 py-2 rounded-full bg-white/60 dark:bg-white/10 backdrop-blur-sm border border-white/40 dark:border-white/20 font-semibold text-gray-900 dark:text-white text-sm hover:bg-white/80 dark:hover:bg-white/20 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
              >
                <Camera size={18} />
                <span>{t('profile.editProfile')}</span>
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
                      <span>✓</span>
                      <span>{t('profile.following')}</span>
                    </>
                  ) : (
                    <>
                      <span>+</span>
                      <span>{t('profile.follow')}</span>
                    </>
                  )}
                </button>

                {/* Message Button */}
                {isFollowing && (
                  <button
                    onClick={handleSendMessage}
                    disabled={messageSending}
                    className="px-6 py-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-bold text-sm hover:shadow-lg hover:shadow-indigo-500/50 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm disabled:opacity-50"
                    title="Gửi tin nhắn"
                  >
                    {messageSending ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <>
                        <MessageCircle size={18} />
                        <span>{t('profile.message')}</span>
                      </>
                    )}
                  </button>
                )}

                {/* Menu Button (3 dots) */}
                <div className="relative">
                  <button
                    onClick={() => setShowMenuOptions(!showMenuOptions)}
                    className="p-2 rounded-full border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-all"
                    title="Thêm tùy chọn"
                  >
                    <MoreVertical size={20} />
                  </button>

                  {/* Menu dropdown */}
                  {showMenuOptions && (
                    <div className="absolute right-0 top-full mt-2 bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl border border-white/30 dark:border-white/10 rounded-2xl shadow-xl z-50">
                      <button
                        onClick={handleToggleBlock}
                        className="w-full px-4 py-2.5 text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 flex items-center gap-2.5 text-sm rounded-lg transition-colors first:rounded-t-lg last:rounded-b-lg"
                      >
                        <AlertCircle size={18} />
                        <span>{isBlocked ? 'Bỏ chặn' : 'Chặn người dùng'}</span>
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
            <p className="text-gray-500 dark:text-gray-400 text-sm italic">Chưa có tiểu sử</p>
          )}

          {/* Joined date & meta */}
          <div className="flex flex-wrap items-center gap-4 text-gray-600 dark:text-gray-400 text-sm pt-1">
            <div className="flex items-center gap-1.5">
              <span>📅</span>
              <span>
                Tham gia{" "}
                {profile.createdAt
                  ? new Date(profile.createdAt).toLocaleDateString("vi-VN", {
                      month: "long",
                      year: "numeric",
                    })
                  : "gần đây"}
              </span>
            </div>
          </div>

          {/* Followers & Following counts */}
          <div className="flex items-center gap-6 pt-1 text-sm">
            <button
              onClick={() => setModalType("following")}
              className="hover:underline flex items-center gap-1 group text-left transition-colors"
            >
              <strong className="font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                {profile.followingCount ?? 0}
              </strong>
              <span className="text-gray-600 dark:text-gray-400">Đang theo dõi</span>
            </button>
            <button
              onClick={() => setModalType("followers")}
              className="hover:underline flex items-center gap-1 group text-left transition-colors"
            >
              <strong className="font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                {profile.followersCount ?? 0}
              </strong>
              <span className="text-gray-600 dark:text-gray-400">Người theo dõi</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─── STICKY TABS BAR (Glass Sticky) ─── */}
      <div className="flex border-b border-gray-200/50 dark:border-gray-800/50 sticky top-[57px] bg-white/70 dark:bg-gray-900/70 backdrop-blur-xl z-10 shadow-sm">
        <button
          onClick={() => setActiveTab("posts")}
          className={`flex-1 py-3.5 text-center text-sm font-semibold transition-all relative ${
            activeTab === "posts"
              ? "text-indigo-600 dark:text-indigo-400 font-bold"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
          }`}
        >
          <span>Bài viết</span>
          {activeTab === "posts" && (
            <div className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full"></div>
          )}
        </button>

        <button
          onClick={() => {
            setActiveTab("reposts");
            setRepostsLoaded(false);
          }}
          className={`flex-1 py-3.5 text-center text-sm font-semibold transition-all relative ${
            activeTab === "reposts"
              ? "text-indigo-600 dark:text-indigo-400 font-bold"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
          }`}
        >
          <span>Bài viết đã đăng lại</span>
          {activeTab === "reposts" && (
            <div className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full"></div>
          )}
        </button>

        <button
          onClick={() => {
            setActiveTab("liked");
            setLikedPostsLoaded(false);
          }}
          className={`flex-1 py-3.5 text-center text-sm font-semibold transition-all relative ${
            activeTab === "liked"
              ? "text-indigo-600 dark:text-indigo-400 font-bold"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
          }`}
        >
          <span>Bài viết đã thích</span>
          {activeTab === "liked" && (
            <div className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full"></div>
          )}
        </button>
      </div>

      {/* ─── TAB CONTENT ─── */}
      <div className="flex-1">
        {/* TAB 1: POSTS */}
        {activeTab === "posts" && (
          <div>
            {postsLoading && posts.length === 0 ? (
              <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                <p className="text-sm">Đang tải bài viết...</p>
              </div>
            ) : posts.length > 0 ? (
              <>
                <div className="divide-y divide-gray-200 dark:divide-gray-800">
                  {posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={{
                        ...post,
                        author: post.author || {
                          id: profile.id,
                          username: profile.username,
                          displayName: profile.displayName,
                          avatarUrl: profile.avatarUrl,
                        },
                        createdAt: post.createdAt
                          ? new Date(post.createdAt).toLocaleDateString("vi-VN", {
                              day: "numeric",
                              month: "short",
                            })
                          : "Vừa xong",
                      }}
                      onLike={() => {}}
                      onBookmark={() => {}}
                    />
                  ))}
                </div>
                
                {/* Load More Button */}
                {postsHasMore && (
                  <div className="p-6 text-center">
                    <button
                      onClick={() => fetchPosts(postsPage + 1)}
                      disabled={postsLoading}
                      className="px-6 py-2 rounded-full bg-white/60 dark:bg-white/10 backdrop-blur-sm border border-white/40 dark:border-white/20 font-semibold text-gray-900 dark:text-white text-sm hover:bg-white/80 dark:hover:bg-white/20 transition-all flex items-center gap-2 mx-auto disabled:opacity-50"
                    >
                      {postsLoading ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Đang tải...</span>
                        </>
                      ) : (
                        <span>Xem thêm bài viết</span>
                      )}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="py-16 text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                  <MessageCircle size={30} />
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Chưa có bài viết nào
                </h3>
                <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                  {isSelf
                    ? "Bạn chưa đăng bài viết nào. Hãy chia sẻ suy nghĩ đầu tiên của bạn!"
                    : `Người dùng @${profile.username} chưa đăng bài viết nào.`}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REPOSTS */}
        {activeTab === "reposts" && (
          <div>
            {repostsLoading ? (
              <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                <p className="text-sm">Đang tải bài viết đã đăng lại...</p>
              </div>
            ) : reposts && reposts.length > 0 ? (
              <div className="divide-y divide-gray-200 dark:divide-gray-800">
                {reposts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={{
                      ...post,
                      createdAt: post.createdAt
                        ? new Date(post.createdAt).toLocaleDateString("vi-VN", {
                            day: "numeric",
                            month: "short",
                          })
                        : "Vừa xong",
                    }}
                    onLike={() => {}}
                    onBookmark={() => {}}
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                  <span>🔄</span>
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Chưa có bài viết đã đăng lại
                </h3>
                <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                  {isSelf
                    ? "Bạn chưa đăng lại bài viết nào."
                    : `@${profile.username} chưa đăng lại bài viết nào.`}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LIKED POSTS */}
        {activeTab === "liked" && (
          <div>
            {likedPostsLoading ? (
              <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                <p className="text-sm">Đang tải bài viết đã thích...</p>
              </div>
            ) : likedPosts && likedPosts.length > 0 ? (
              <div className="divide-y divide-gray-200 dark:divide-gray-800">
                {likedPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={{
                      ...post,
                      createdAt: post.createdAt
                        ? new Date(post.createdAt).toLocaleDateString("vi-VN", {
                            day: "numeric",
                            month: "short",
                          })
                        : "Vừa xong",
                    }}
                    onLike={() => {}}
                    onBookmark={() => {}}
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                  <span>❤️</span>
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Chưa có bài viết đã thích
                </h3>
                <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                  {isSelf
                    ? "Bạn chưa thích bài viết nào."
                    : `@${profile.username} chưa thích bài viết nào.`}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─── FOLLOWERS/FOLLOWING MODAL (Glass Card) ─── */}
      {modalType && (
        <div
          className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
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
                  ? `Người theo dõi (${profile.followersCount ?? 0})`
                  : `Đang theo dõi (${profile.followingCount ?? 0})`}
              </h3>
              <button
                onClick={() => setModalType(null)}
                className="p-1 rounded-full text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <span>✕</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto flex-1">
              {modalType === "followers" ? (
                followersLoading ? (
                  <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                    <p className="text-sm">Đang tải danh sách người theo dõi...</p>
                  </div>
                ) : followers.length > 0 ? (
                  <div className="divide-y divide-white/20 dark:divide-white/10">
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
                  <div className="py-16 text-center px-4">
                    <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                      <span>👥</span>
                    </div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      Chưa có người theo dõi
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                      {isSelf
                        ? "Khi có người theo dõi bạn, họ sẽ xuất hiện tại đây."
                        : `Chưa có ai theo dõi @${profile.username}.`}
                    </p>
                  </div>
                )
              ) : followingLoading ? (
                <div className="p-8 text-center text-gray-600 dark:text-gray-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                  <p className="text-sm">Đang tải danh sách đang theo dõi...</p>
                </div>
              ) : following.length > 0 ? (
                <div className="divide-y divide-white/20 dark:divide-white/10">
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
                <div className="py-16 text-center px-4">
                  <div className="w-14 h-14 rounded-2xl bg-white/50 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center text-gray-400 dark:text-gray-500 mx-auto mb-3 border border-white/30 dark:border-white/10">
                    <span>🔍</span>
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Chưa theo dõi ai
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 max-w-xs mx-auto">
                    {isSelf
                      ? "Bạn chưa theo dõi người dùng nào. Hãy tìm kiếm và kết nối bạn bè!"
                      : `@${profile.username} chưa theo dõi ai.`}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── EDIT PROFILE MODAL (Glass Backdrop + Rounded Content) ─── */}
      {isEditOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white/95 dark:bg-white/10 backdrop-blur-xl border border-white/40 dark:border-white/20 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-white/30 dark:border-white/10 flex items-center justify-between bg-white/60 dark:bg-white/5 backdrop-blur-md">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {t('profile.editProfile')}
              </h3>
              <button
                onClick={() => setIsEditOpen(false)}
                className="p-1 rounded-full text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <span>✕</span>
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
                  Tên hiển thị
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={editForm.displayName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, displayName: e.target.value })
                  }
                  placeholder="Nhập tên hiển thị của bạn..."
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-300/50 dark:border-white/20 bg-white/70 dark:bg-white/10 backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-600/50 dark:focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-600/30 dark:focus:ring-indigo-400/30 outline-none transition-colors"
                />
              </div>

              {/* Bio */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-semibold text-gray-900 dark:text-white">
                    Tiểu sử (Bio)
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
                  placeholder="Giới thiệu đôi nét về bản thân bạn..."
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-300/50 dark:border-white/20 bg-white/70 dark:bg-white/10 backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-600/50 dark:focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-600/30 dark:focus:ring-indigo-400/30 outline-none transition-colors resize-none"
                />
              </div>

              {/* Avatar Upload Section */}
              <div>
                <label className="block text-sm font-semibold text-gray-900 dark:text-white mb-2">
                  Ảnh đại diện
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
                      <span>👤</span>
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
                        <span>Tải ảnh từ máy</span>
                      </button>

                      {editForm.avatarUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditForm((prev) => ({ ...prev, avatarUrl: "" }))
                          }
                          className="px-3 py-1.5 rounded-full border border-gray-400/50 dark:border-white/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-xs font-semibold transition-colors"
                        >
                          Xóa ảnh
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1.5 truncate">
                      Chọn file JPG, PNG, WebP từ máy tính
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
                    placeholder="Hoặc dán URL ảnh đại diện..."
                    className="w-full px-4 py-2.5 rounded-2xl border border-gray-300/50 dark:border-white/20 bg-white/70 dark:bg-white/10 backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-600/50 dark:focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-600/30 dark:focus:ring-indigo-400/30 outline-none transition-colors text-xs"
                  />
                </div>
              </div>

              {/* Cover Upload Section */}
              <div>
                <label className="block text-sm font-semibold text-gray-900 dark:text-white mb-2">
                  Ảnh bìa (Cover)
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
                      <span>🖼️</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => coverFileInputRef.current?.click()}
                      className="px-4 py-1.5 rounded-full bg-indigo-100/60 dark:bg-indigo-900/30 backdrop-blur-sm border border-indigo-300/50 dark:border-indigo-700/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-200/60 dark:hover:bg-indigo-900/50 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <Camera size={18} />
                      <span>Tải ảnh bìa từ máy</span>
                    </button>

                    {editForm.coverUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditForm((prev) => ({ ...prev, coverUrl: "" }))
                        }
                        className="px-3 py-1.5 rounded-full border border-gray-400/50 dark:border-white/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-xs font-semibold transition-colors"
                      >
                        Xóa ảnh bìa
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
                    placeholder="Hoặc dán URL ảnh bìa..."
                    className="w-full px-4 py-2.5 rounded-2xl border border-gray-300/50 dark:border-white/20 bg-white/70 dark:bg-white/10 backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-600/50 dark:focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-600/30 dark:focus:ring-indigo-400/30 outline-none transition-colors text-xs"
                  />
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/20 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  disabled={editSaving}
                  className="px-5 py-2 rounded-full border border-gray-400/50 dark:border-white/30 font-semibold text-gray-900 dark:text-white text-sm hover:bg-gray-100/50 dark:hover:bg-white/10 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-6 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold text-sm hover:shadow-lg hover:shadow-indigo-500/50 shadow-md flex items-center gap-2 disabled:opacity-50 transition-all"
                >
                  {editSaving ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <span>Lưu thay đổi</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

// ──────────────────────────────────────────────────────
// UserFollowCard Component (Glass Card with Lucide Icons)
// ──────────────────────────────────────────────────────
function UserFollowCard({
  user,
  isCurrentUser,
  actionLoading,
  onToggleFollow,
}) {
  return (
    <div className="p-4 hover:bg-white/40 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-4 backdrop-blur-sm border-b border-white/20 dark:border-white/10 last:border-0">
      <Link
        to={`/profile/${user.username}`}
        className="flex items-center gap-3 flex-1 min-w-0 group"
      >
        <img
          src={
            user.avatarUrl ||
            user.avatar ||
            "https://via.placeholder.com/48?text=U"
          }
          alt={user.displayName || user.username}
          className="w-12 h-12 rounded-full object-cover border-2 border-white/30 dark:border-white/20 flex-shrink-0 shadow-sm"
        />
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
            {user.displayName || user.username}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400 truncate">@{user.username}</p>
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
