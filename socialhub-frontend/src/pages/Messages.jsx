import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Search,
  Send,
  Plus,
  Trash2,
  Edit,
  Undo2,
  Pin,
  Share2,
  Reply,
  Settings,
  Users,
  Phone,
  Video,
  Loader2,
  X,
  ChevronDown,
  MoreVertical,
  Heart,
  ArrowLeft,
  MessagesSquare,
  MessageCircle,
  Archive,
  ArchiveRestore,
  ShieldCheck,
  ShieldOff,
  Camera,
  Tag,
  History,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Ban,
  AlertTriangle,
  RefreshCw,
  Smile,
} from "lucide-react";
import ThreadPanel from "../components/chat/ThreadPanel";
import ThreadList, { ThreadSummary } from "../components/chat/ThreadList";
import { useThreads } from "../components/chat/useThreads";
import chatService from "../services/chatService";
import userService from "../services/userService";
import nicknameService from "../services/nicknameService";
import websocketService from "../services/websocketService";
import CallStateManager, {
  CALL_STATES,
  CALL_EVENTS,
} from "../utils/callStateMachine";
import {
  CallControls,
  PermissionsHandler,
  NetworkRecovery,
  AudioFocusManager,
} from "../utils/callControls";
import AdvancedCallModal from "../components/AdvancedCallModal";
import { MessageBody, EMOJI_LIST, useChatAttachments, chatPayload, renderAttachmentPreview } from "../components/chat/MessageBody";
import Avatar from "../components/ui/Avatar";
import GroupAvatar from "../components/GroupAvatar";
import { getImageUploadError, validateImageFile } from "../utils/imageUpload";

const VIDEO_MEDIA_FALLBACK_ERRORS = new Set([
  "NotAllowedError",
  "NotFoundError",
  "NotReadableError",
  "OverconstrainedError",
  "ConstraintNotSatisfiedError",
]);

// ════════════════════════════════════════════════════════════════════════════
// MODALS & SUB-COMPONENTS
// ════════════════════════════════════════════════════════════════════════════

// Forward Message Modal
function ForwardModal({
  show,
  onClose,
  conversations,
  currentUserId,
  onForward,
  activeConvId,
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const filtered = conversations.filter((c) => {
    if (c.id === activeConvId) return false;
    const name = c.isGroup
      ? c.groupName
      : c.participants?.find((p) => p.userId !== currentUserId)?.displayName ||
        "User";
    return name.toLowerCase().includes(search.toLowerCase());
  });

  const handleForward = async () => {
    if (selected.size === 0) return;
    setLoading(true);
    try {
      await onForward(Array.from(selected));
      setSelected(new Set());
      setSearch("");
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/20 border border-white/30 dark:border-white/10 max-w-md w-full max-h-96 overflow-hidden flex flex-col">
        <div className="p-4 border-b border-white/20 dark:border-white/10 flex justify-between items-center">
          <h2 className="font-bold text-zinc-900 dark:text-white">
            {t("messages.forward")}
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
          >
            <X size={20} className="text-zinc-600 dark:text-zinc-400" />
          </button>
        </div>

        <div className="relative p-3 border-b border-white/20 dark:border-white/10">
          <Search
            size={16}
            className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("common.search")}
            className="w-full pl-8 pr-3 py-2 bg-white/50 dark:bg-white/5 rounded-xl text-sm dark:text-white outline-none focus:ring-2 focus:ring-emerald-400/60 border border-white/20 dark:border-white/10 transition-all"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {filtered.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-6">
              {t("messages.noConversations")}
            </p>
          ) : (
            filtered.map((conv) => {
              const other = conv.participants?.find(
                (p) => p.userId !== currentUserId,
              );
              const name = conv.isGroup
                ? conv.groupName
                : other?.displayName || "User";
              const isSelected = selected.has(conv.id);
              return (
                <button
                  key={conv.id}
                  onClick={() => {
                    const next = new Set(selected);
                    if (isSelected) next.delete(conv.id);
                    else next.add(conv.id);
                    setSelected(next);
                  }}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors ${
                    isSelected
                      ? "bg-emerald-100/50 dark:bg-emerald-900/30"
                      : "hover:bg-white/30 dark:hover:bg-white/10"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {}}
                    className="w-4 h-4 cursor-pointer"
                  />
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                      {name}
                    </p>
                    {conv.isGroup && (
                      <p className="text-xs text-zinc-500">
                        {conv.participants?.length} {t("messages.members")}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="bg-white/40 dark:bg-white/5 px-4 py-3 flex gap-2 border-t border-white/20 dark:border-white/10">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-zinc-200 dark:bg-zinc-600 text-zinc-900 dark:text-white rounded-xl hover:bg-zinc-300 dark:hover:bg-zinc-500 disabled:opacity-50 font-medium transition-colors"
          >
            {t("common.cancel")}
          </button>
          <button
            onClick={handleForward}
            disabled={loading || selected.size === 0}
            className="flex-1 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:shadow-lg hover:shadow-emerald-400/30 disabled:opacity-50 font-medium transition-all flex items-center justify-center gap-2"
          >
            <Share2 size={16} />
            {loading ? "..." : t("messages.forward")}
          </button>
        </div>
      </div>
    </div>
  );
}

// Search Messages Modal
function SearchMessagesModal({
  show,
  onClose,
  conversationId,
  activeConv,
  currentUser,
  onSelectMessage,
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchTimeout = useRef(null);

  const handleSearch = (val) => {
    setQuery(val);
    clearTimeout(searchTimeout.current);
    if (!val.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    searchTimeout.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await chatService.searchMessages(conversationId, val);
        setResults(res?.content ?? res?.data?.content ?? []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
        setSearching(false);
      }
    }, 300);
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/20 border border-white/30 dark:border-white/10 max-w-md w-full max-h-96 overflow-hidden flex flex-col">
        <div className="p-4 border-b border-white/20 dark:border-white/10 flex justify-between items-center">
          <h2 className="font-bold text-zinc-900 dark:text-white">
            {t("messages.searchMessages")}
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
          >
            <X size={20} className="text-zinc-600 dark:text-zinc-400" />
          </button>
        </div>

        <div className="relative p-3 border-b border-white/20 dark:border-white/10">
          <Search
            size={16}
            className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400"
          />
          <input
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder={t("messages.searchPlaceholder")}
            className="w-full pl-8 pr-3 py-2 bg-white/50 dark:bg-white/5 rounded-xl text-sm dark:text-white outline-none focus:ring-2 focus:ring-emerald-400/60 border border-white/20 dark:border-white/10 transition-all"
            autoFocus
          />
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {searching && (
            <div className="flex justify-center py-4">
              <Loader2 size={18} className="animate-spin text-emerald-600" />
            </div>
          )}
          {!searching && query.trim() && results.length === 0 && (
            <p className="text-sm text-zinc-500 text-center py-6">
              {t("messages.noResultsFound")}
            </p>
          )}
          {results.map((msg, idx) => {
            const sender = activeConv?.participants?.find(
              (p) => p.userId === msg.senderId,
            );
            return (
              <button
                key={msg.id}
                onClick={() => {
                  onSelectMessage(msg);
                  onClose();
                }}
                className="w-full text-left p-3 bg-white/30 dark:bg-white/10 hover:bg-white/50 dark:hover:bg-white/15 rounded-lg transition-colors border border-white/20 dark:border-white/10"
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {sender?.displayName || "User"}
                    </p>
                    <p className="text-sm text-zinc-900 dark:text-white truncate">
                      {msg.content}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">
                      {new Date(msg.createdAt).toLocaleString("vi-VN")}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Create Group Modal
function CreateGroupModal({
  onClose,
  onCreated,
  allUsers,
  currentUserId,
  conversations,
}) {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const [groupName, setGroupName] = useState("");
  const [groupAvatarUrl, setGroupAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState("");
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [followingUsers, setFollowingUsers] = useState([]);
  const avatarInputRef = useRef(null);

  useEffect(() => {
    const fetchFollowing = async () => {
      try {
        const res = await userService.getFollowing(currentUserId);
        const following = res?.data ?? res ?? [];
        setFollowingUsers(Array.isArray(following) ? following : []);
      } catch (e) {
        console.error("Failed to load following list:", e);
        setFollowingUsers([]);
      }
    };
    fetchFollowing();
  }, [currentUserId]);

  const getSuggestedUserIds = () => {
    const suggestedIds = new Set();
    conversations.forEach((conv) => {
      if (!conv.isGroup) {
        const partner = conv.participants?.find(
          (p) => p.userId !== currentUserId,
        );
        if (partner) suggestedIds.add(partner.userId);
      }
    });
    followingUsers.forEach((u) => {
      if (u.id) suggestedIds.add(u.id);
      if (u.userId) suggestedIds.add(u.userId);
      if (u.followingId) suggestedIds.add(u.followingId);
    });
    return suggestedIds;
  };

  const suggestedIds = getSuggestedUserIds();

  const suggestedUsers = allUsers.filter(
    (u) =>
      u.id !== currentUserId &&
      suggestedIds.has(u.id) &&
      !selectedMembers.includes(u.id),
  );

  const filteredUsers = (() => {
    let users = suggestedUsers;
    if (searchTerm.trim()) {
      users = users.filter(
        (u) =>
          u.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.username?.toLowerCase().includes(searchTerm.toLowerCase()),
      );
    }
    return users;
  })();

  const toggleMember = (userId) => {
    setSelectedMembers((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationError = validateImageFile(file, t);
    if (validationError) {
      setAvatarUploadError(validationError);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
      return;
    }

    setAvatarUploadError("");
    setUploadingAvatar(true);
    try {
      const res = await chatService.uploadAttachment(file);
      const data = res?.data ?? res;
      console.log("[Avatar Upload] Response:", res);
      console.log("[Avatar Upload] Data:", data);
      console.log("[Avatar Upload] URL:", data?.url);
      if (data?.url) {
        setGroupAvatarUrl(data.url);
        console.log("[Avatar Upload] Set URL:", data.url);
      } else {
        setAvatarUploadError(t("imageUpload.uploadFailed"));
      }
    } catch (err) {
      console.error("Failed to upload group avatar:", err);
      setAvatarUploadError(getImageUploadError(err, t));
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const handleCreate = async () => {
    if (!groupName.trim()) {
      alert(t("common.required"));
      return;
    }
    if (selectedMembers.length < 3) {
      alert(`${t("messages.minimumMembers")} 3`);
      return;
    }

    console.log("[CreateGroup] Payload:", {
      groupName: groupName.trim(),
      memberIds: selectedMembers,
      groupAvatarUrl: groupAvatarUrl || null,
    });

    setLoading(true);
    try {
      const payload = {
        groupName: groupName.trim(),
        memberIds: selectedMembers,
      };
      if (groupAvatarUrl) {
        payload.groupAvatarUrl = groupAvatarUrl;
      }
      console.log("[CreateGroup] Final Payload:", payload);
      const res = await chatService.createGroup(payload);
      console.log("[CreateGroup] Response:", res);
      const newConv = res.data ?? res;
      onCreated?.(newConv);
      onClose?.();
    } catch (e) {
      console.error(e);
      alert(
        t("common.error") + ": " + (e?.response?.data?.message || e.message),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="bg-white/65 dark:bg-zinc-900/70 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/20 border border-white/30 dark:border-white/10 max-w-md w-full max-h-[85vh] overflow-hidden flex flex-col"
      >
        <div className="p-4 border-b border-white/20 dark:border-white/10 flex justify-between items-center">
          <h2 className="font-bold text-zinc-900 dark:text-zinc-100">
            {t("messages.createGroup")}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/40 dark:hover:bg-white/10 transition-colors"
          >
            <X size={20} className="text-zinc-700 dark:text-zinc-300" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Group Avatar Picker */}
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <Avatar src={groupAvatarUrl} name={groupName || "G"} size="xl" />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform disabled:opacity-50"
                title={t("messages.groupAvatar")}
              >
                {uploadingAvatar ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Camera size={14} />
                )}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </div>
            <div className="flex-1 min-w-0">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5 block">
                {t("messages.groupName")}
              </label>
              <input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder={t("messages.enterGroupName")}
                className="w-full px-3 py-2 bg-white/50 dark:bg-white/5 rounded-xl text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-emerald-400/60 border border-white/30 dark:border-white/10 transition-all"
              />
            </div>
          </div>

          {avatarUploadError && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {avatarUploadError}
            </p>
          )}

          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2 block">
              {t("messages.selectMembers")} ({selectedMembers.length})
            </label>

            <div className="relative mb-3">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
              />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t("messages.searchUsers")}
                className="w-full pl-9 pr-3 py-2 bg-white/50 dark:bg-white/5 rounded-xl text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-emerald-400/60 border border-white/30 dark:border-white/10 transition-all"
              />
            </div>

            {/* Selected Members as Chips */}
            {selectedMembers.length > 0 && (
              <div className="flex flex-wrap gap-2 p-2 bg-white/30 dark:bg-white/5 rounded-xl mb-3">
                {selectedMembers.map((memberId) => {
                  const member = allUsers.find((u) => u.id === memberId);
                  return member ? (
                    <button
                      key={memberId}
                      onClick={() => toggleMember(memberId)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-full text-xs font-medium hover:bg-emerald-200/70 dark:hover:bg-emerald-800/40 transition-colors group"
                    >
                      <Avatar
                        src={member.avatarUrl}
                        name={member.displayName}
                        size="xs"
                      />
                      <span className="max-w-[100px] truncate">
                        {member.displayName}
                      </span>
                      <X
                        size={14}
                        className="ml-0.5 opacity-60 group-hover:opacity-100"
                      />
                    </button>
                  ) : null;
                })}
              </div>
            )}

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {filteredUsers.length === 0 ? (
                <p className="text-sm text-zinc-600 dark:text-zinc-400 text-center py-4">
                  {searchTerm.trim()
                    ? t("messages.noUsersFound")
                    : t("messages.noUsersToAdd")}
                </p>
              ) : (
                filteredUsers.map((user) => (
                  <button
                    key={user.id}
                    onClick={() => toggleMember(user.id)}
                    className={`w-full flex items-center gap-3 p-2 rounded-xl transition-colors ${
                      selectedMembers.includes(user.id)
                        ? "bg-emerald-100/70 dark:bg-emerald-900/40"
                        : "hover:bg-white/40 dark:hover:bg-white/10"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedMembers.includes(user.id)}
                      onChange={() => {}}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <Avatar
                      src={user.avatarUrl}
                      name={user.displayName}
                      size="xs"
                    />
                    <div className="flex-1 text-left min-w-0">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {user.displayName}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                        @{user.username}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="bg-white/40 dark:bg-white/5 px-4 py-3 flex gap-2 border-t border-white/20 dark:border-white/10">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-white/50 dark:bg-white/10 text-zinc-900 dark:text-zinc-100 rounded-xl hover:bg-white/70 dark:hover:bg-white/20 disabled:opacity-50 font-medium transition-colors border border-white/20 dark:border-white/10"
          >
            {t("common.cancel")}
          </button>
          <button
            onClick={handleCreate}
            disabled={
              loading ||
              uploadingAvatar ||
              !groupName.trim() ||
              selectedMembers.length < 3
            }
            className="flex-1 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:scale-[1.02] hover:shadow-lg hover:shadow-emerald-400/30 disabled:opacity-50 font-medium transition-all"
          >
            {loading ? "..." : t("messages.create")}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// Group Management Modal
function GroupManagementModal({
  conversation,
  currentUserId,
  nicknames = {},
  onOpenNickname,
  onClose,
  onUpdate,
  onDelete,
  onLeave,
}) {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const [tab, setTab] = useState("members");
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState("");
  const [convData, setConvData] = useState(conversation);
  const [groupName, setGroupName] = useState(conversation?.groupName || "");
  const [members, setMembers] = useState(conversation?.participants || []);
  const [searchUser, setSearchUser] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const searchDebounce = useRef(null);
  const avatarInputRef = useRef(null);
  const adminIds = convData?.adminIds || [];
  const isAdmin = adminIds.includes(currentUserId);

  useEffect(() => {
    setConvData(conversation);
    setGroupName(conversation?.groupName || "");
    setMembers(conversation?.participants || []);
  }, [conversation]);

  const handleSearchUsers = (val) => {
    setSearchUser(val);
    clearTimeout(searchDebounce.current);
    if (!val.trim()) {
      setSearchResults([]);
      return;
    }
    searchDebounce.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await userService.searchUsers(val);
        const allUsers = Array.isArray(res) ? res : (res?.data ?? []);
        const alreadyInGroup = members.map((m) => m.userId);
        setSearchResults(
          allUsers.filter((u) => !alreadyInGroup.includes(u.id)),
        );
      } catch (e) {
        console.error(e);
      } finally {
        setSearching(false);
      }
    }, 400);
  };

  const syncUpdatedConv = (res) => {
    const updatedConv = res?.data ?? res;
    if (updatedConv && updatedConv.id) {
      setConvData(updatedConv);
      if (updatedConv.participants) setMembers(updatedConv.participants);
      if (updatedConv.groupName) setGroupName(updatedConv.groupName);
      onUpdate?.(updatedConv);
    }
    return updatedConv;
  };

  const handleAddMember = async (userId) => {
    setLoading(true);
    try {
      const res = await chatService.updateConversation(conversation.id, {
        addMemberIds: [userId],
      });
      syncUpdatedConv(res);
      setSearchUser("");
      setSearchResults([]);
    } catch (e) {
      console.error(e);
      alert(e?.response?.data?.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!window.confirm(t("messages.confirmRemoveMember"))) return;
    setLoading(true);
    try {
      const res = await chatService.updateConversation(conversation.id, {
        removeMemberIds: [userId],
      });
      syncUpdatedConv(res);
    } catch (e) {
      console.error(e);
      alert(e?.response?.data?.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handlePromoteMember = async (memberId) => {
    setLoading(true);
    try {
      const res = await chatService.promoteMember(conversation.id, memberId);
      syncUpdatedConv(res);
    } catch (e) {
      console.error(e);
      alert(e?.response?.data?.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleDemoteMember = async (memberId) => {
    setLoading(true);
    try {
      const res = await chatService.demoteMember(conversation.id, memberId);
      syncUpdatedConv(res);
    } catch (e) {
      console.error(e);
      alert(e?.response?.data?.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleUploadGroupAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationError = validateImageFile(file, t);
    if (validationError) {
      setAvatarUploadError(validationError);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
      return;
    }

    setAvatarUploadError("");
    setUploadingAvatar(true);
    try {
      const avatarRes = await chatService.uploadGroupAvatar(
        conversation.id,
        file,
      );
      const newAvatarUrl = avatarRes?.data ?? avatarRes;
      const updated = { ...convData, groupAvatarUrl: newAvatarUrl };
      setConvData(updated);
      onUpdate?.(updated);
    } catch (e) {
      console.error(e);
      setAvatarUploadError(getImageUploadError(e, t));
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const handleUpdateGroupName = async () => {
    if (!groupName.trim()) {
      alert(t("common.required"));
      return;
    }
    setLoading(true);
    try {
      const res = await chatService.updateConversation(conversation.id, {
        groupName: groupName.trim(),
      });
      syncUpdatedConv(res);
      alert(t("common.success"));
    } catch (e) {
      console.error(e);
      alert(e?.response?.data?.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm(t("messages.confirmDeleteGroup"))) return;
    setLoading(true);
    try {
      await chatService.deleteConversation(conversation.id);
      onDelete?.();
      onClose?.();
    } catch (e) {
      console.error(e);
      alert(t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveGroup = async () => {
    if (!window.confirm(t("messages.confirmLeaveGroup"))) return;
    setLoading(true);
    try {
      await chatService.leaveConversation(conversation.id);
      onLeave?.();
      onClose?.();
    } catch (e) {
      console.error(e);
      alert(t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="bg-white/65 dark:bg-zinc-900/70 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/20 border border-white/30 dark:border-white/10 max-w-md w-full max-h-[85vh] overflow-hidden flex flex-col"
      >
        <div className="p-4 border-b border-white/20 dark:border-white/10 flex justify-between items-center gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <GroupAvatar conversation={convData} size="md" />
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow hover:scale-105 transition-transform disabled:opacity-50"
                    title={t("messages.changeGroupAvatar")}
                  >
                    {uploadingAvatar ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Camera size={12} />
                    )}
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={handleUploadGroupAvatar}
                  />
                </>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-zinc-900 dark:text-zinc-100 truncate">
                {convData?.groupName}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {members.length} {t("messages.members")}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/40 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X size={20} className="text-zinc-700 dark:text-zinc-300" />
          </button>
        </div>

        {avatarUploadError && (
          <p className="px-4 pt-3 text-sm text-red-600 dark:text-red-400" role="alert">
            {avatarUploadError}
          </p>
        )}

        <div className="flex border-b border-white/20 dark:border-white/10">
          <button
            onClick={() => setTab("members")}
            className={`flex-1 py-3 text-center font-medium text-sm transition-colors ${tab === "members" ? "text-emerald-600 dark:text-emerald-400 border-b-2 border-emerald-600" : "text-zinc-600 dark:text-zinc-400"}`}
          >
            {t("messages.members")} ({members.length})
          </button>
          <button
            onClick={() => setTab("settings")}
            className={`flex-1 py-3 text-center font-medium text-sm transition-colors ${tab === "settings" ? "text-emerald-600 dark:text-emerald-400 border-b-2 border-emerald-600" : "text-zinc-600 dark:text-zinc-400"}`}
          >
            {t("common.settings")}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === "members" && (
            <div className="space-y-3">
              {isAdmin && (
                <div className="relative mb-4">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                  />
                  <input
                    value={searchUser}
                    onChange={(e) => handleSearchUsers(e.target.value)}
                    placeholder={t("messages.addMember")}
                    className="w-full pl-9 pr-3 py-2 bg-white/50 dark:bg-white/5 rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-400/60 text-zinc-900 dark:text-zinc-100 border border-white/30 dark:border-white/10 transition-all"
                  />
                </div>
              )}

              {searching && (
                <div className="flex justify-center py-2">
                  <Loader2 size={18} className="animate-spin text-emerald-600" />
                </div>
              )}

              {searchUser && searchResults.length > 0 && (
                <div className="mb-3 pb-3 border-b border-white/20 dark:border-white/10">
                  {searchResults.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => handleAddMember(user.id)}
                      disabled={loading}
                      className="w-full flex items-center gap-2 p-3 bg-white/30 dark:bg-white/10 hover:bg-white/50 dark:hover:bg-white/20 rounded-lg transition-colors mb-1 border border-white/20 dark:border-white/10"
                    >
                      <Avatar
                        src={user.avatarUrl}
                        name={user.displayName}
                        size="xs"
                      />
                      <span className="text-sm text-zinc-900 dark:text-zinc-100 flex-1 text-left truncate">
                        {user.displayName}
                      </span>
                      <Plus size={16} className="text-emerald-600 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {members.map((member) => {
                const memberIsAdmin = adminIds.includes(member.userId);
                const memberDisplayName =
                  nicknames[member.userId] || member.displayName;
                return (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between gap-2 p-3 bg-white/40 dark:bg-white/10 hover:bg-white/60 dark:hover:bg-white/20 rounded-xl transition-colors border border-white/20 dark:border-white/10"
                  >
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <Avatar
                        src={member.avatarUrl}
                        name={memberDisplayName}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {memberDisplayName}
                          </p>
                          {nicknames[member.userId] && (
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                              ({member.displayName})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {member.userId === currentUserId && (
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              ({t("messages.you")})
                            </span>
                          )}
                          {memberIsAdmin && (
                            <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                              {t("messages.admin")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {member.userId !== currentUserId && onOpenNickname && (
                        <button
                          onClick={() => onOpenNickname(member)}
                          disabled={loading}
                          className="p-1.5 hover:bg-white/50 dark:hover:bg-white/10 rounded-lg transition-colors text-zinc-600 dark:text-zinc-300"
                          title={t("messages.setNickname")}
                        >
                          <Tag size={15} />
                        </button>
                      )}
                      {isAdmin && member.userId !== currentUserId && (
                        <>
                          {memberIsAdmin ? (
                            <button
                              onClick={() => handleDemoteMember(member.userId)}
                              disabled={loading}
                              className="p-1.5 hover:bg-amber-100 dark:hover:bg-amber-900/30 rounded-lg transition-colors text-amber-600 dark:text-amber-400"
                              title={t("messages.demoteAdmin")}
                            >
                              <ShieldOff size={15} />
                            </button>
                          ) : (
                            <button
                              onClick={() => handlePromoteMember(member.userId)}
                              disabled={loading}
                              className="p-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 rounded-lg transition-colors text-emerald-600 dark:text-emerald-400"
                              title={t("messages.promoteAdmin")}
                            >
                              <ShieldCheck size={15} />
                            </button>
                          )}
                          <button
                            onClick={() => handleRemoveMember(member.userId)}
                            disabled={loading}
                            className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-lg transition-colors text-red-600"
                            title={t("common.delete")}
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "settings" && (
            <div className="space-y-4">
              {isAdmin && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2 block">
                      {t("messages.groupAvatar")}
                    </label>
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="w-full px-4 py-2.5 bg-white/50 dark:bg-white/5 hover:bg-white/70 dark:hover:bg-white/10 text-zinc-900 dark:text-zinc-100 rounded-xl text-sm font-medium border border-white/30 dark:border-white/10 flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                    >
                      {uploadingAvatar ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Camera size={16} />
                      )}
                      <span>
                        {uploadingAvatar
                          ? t("messages.uploadingAvatar")
                          : t("messages.changeGroupAvatar")}
                      </span>
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2 block">
                      {t("messages.groupName")}
                    </label>
                    <div className="flex gap-2">
                      <input
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        className="flex-1 px-3 py-2 bg-white/50 dark:bg-white/5 rounded-xl text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-emerald-400/60 border border-white/30 dark:border-white/10 transition-all"
                      />
                      <button
                        onClick={handleUpdateGroupName}
                        disabled={loading}
                        className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-sm hover:scale-[1.02] hover:shadow-lg hover:shadow-emerald-400/30 disabled:opacity-50 font-medium transition-all shrink-0"
                      >
                        {t("common.save")}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                onClick={handleLeaveGroup}
                disabled={loading}
                className="w-full px-4 py-2.5 bg-amber-100/80 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 rounded-xl text-sm font-medium hover:bg-amber-200/80 dark:hover:bg-amber-900/30 disabled:opacity-50 transition-colors border border-amber-200 dark:border-amber-900/30"
              >
                {t("messages.leaveGroup")}
              </button>

              {isAdmin && (
                <button
                  onClick={handleDeleteGroup}
                  disabled={loading}
                  className="w-full px-4 py-2.5 bg-rose-100/80 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 rounded-xl text-sm font-medium hover:bg-rose-200/80 dark:hover:bg-rose-900/30 disabled:opacity-50 transition-colors border border-rose-200 dark:border-rose-900/30"
                >
                  {t("messages.deleteGroup")}
                </button>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// Nickname Modal
function NicknameModal({
  show,
  targetUser,
  currentNickname,
  onClose,
  onSaved,
}) {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const [value, setValue] = useState(currentNickname || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValue(currentNickname || "");
  }, [currentNickname, targetUser?.userId, show]);

  if (!show || !targetUser) return null;

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await nicknameService.setNickname(targetUser.userId, value.trim());
      onSaved?.(targetUser.userId, value.trim());
      onClose?.();
    } catch (err) {
      console.error("Failed to set nickname:", err);
      alert(err?.response?.data?.message || t("common.error"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="bg-white/65 dark:bg-zinc-900/70 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/20 border border-white/30 dark:border-white/10 max-w-sm w-full overflow-hidden"
      >
        <div className="p-4 border-b border-white/20 dark:border-white/10 flex justify-between items-center">
          <h2 className="font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <Tag size={18} className="text-emerald-600 dark:text-emerald-400" />
            <span>{t("messages.setNickname")}</span>
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-xl hover:bg-white/40 dark:hover:bg-white/10 transition-colors"
          >
            <X size={20} className="text-zinc-700 dark:text-zinc-300" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-4 space-y-4">
          <div className="flex items-center gap-3">
            <Avatar
              src={targetUser.avatarUrl}
              name={targetUser.displayName}
              size="md"
            />
            <div className="min-w-0">
              <p className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                {targetUser.displayName}
              </p>
              {targetUser.username && (
                <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                  @{targetUser.username}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5 block">
              {t("messages.nickname")}
            </label>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={50}
              placeholder={t("messages.enterNickname")}
              className="w-full px-3 py-2.5 bg-white/50 dark:bg-white/5 rounded-xl text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-emerald-400/60 border border-white/30 dark:border-white/10 transition-all"
              autoFocus
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 px-4 py-2 bg-white/50 dark:bg-white/10 text-zinc-900 dark:text-zinc-100 rounded-xl hover:bg-white/70 dark:hover:bg-white/20 disabled:opacity-50 font-medium text-sm transition-colors border border-white/20 dark:border-white/10"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:scale-[1.02] hover:shadow-lg hover:shadow-emerald-400/30 disabled:opacity-50 font-medium text-sm transition-all"
            >
              {saving ? "..." : t("common.save")}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

// Call History Modal
function CallHistoryModal({
  show,
  conversationId,
  currentUserId,
  onClose,
  onCallBack,
}) {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchCalls = async () => {
    if (!conversationId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await chatService.getCallHistory(conversationId, 0, 30);
      const list = res?.data?.content ?? res?.content ?? [];
      setCalls(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error("Failed to load call history:", e);
      setError(t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (show && conversationId) {
      fetchCalls();
    }
  }, [show, conversationId]);

  if (!show) return null;

  const formatDurationMs = (ms) => {
    if (!ms || ms <= 0) return null;
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="bg-white/65 dark:bg-zinc-900/70 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/20 border border-white/30 dark:border-white/10 max-w-md w-full max-h-[80vh] overflow-hidden flex flex-col"
      >
        <div className="p-4 border-b border-white/20 dark:border-white/10 flex justify-between items-center">
          <h2 className="font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <History
              size={20}
              className="text-emerald-600 dark:text-emerald-400"
            />
            <span>{t("messages.callHistory")}</span>
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/40 dark:hover:bg-white/10 transition-colors"
          >
            <X size={20} className="text-zinc-700 dark:text-zinc-300" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loading && (
            <div className="flex justify-center py-10">
              <Loader2 size={24} className="animate-spin text-emerald-600" />
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
              <AlertTriangle size={32} className="text-rose-500" />
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                {error}
              </p>
              <button
                onClick={fetchCalls}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-medium flex items-center gap-1.5 hover:scale-[1.02] transition-transform"
              >
                <RefreshCw size={14} />
                {t("messages.retry")}
              </button>
            </div>
          )}

          {!loading && !error && calls.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <History size={40} className="text-zinc-400 mb-2" />
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {t("messages.noCallHistory")}
              </p>
            </div>
          )}

          {!loading &&
            !error &&
            calls.map((call) => {
              const isOutgoing = call.callerId === currentUserId;
              const isMissedOrDeclined = [
                "MISSED",
                "DECLINED",
                "FAILED",
              ].includes(call.status);
              const durText = formatDurationMs(call.duration);
              const statusText =
                call.status === "MISSED"
                  ? t("messages.missedCall")
                  : call.status === "DECLINED"
                    ? t("messages.declinedCall")
                    : isOutgoing
                      ? t("messages.outgoingCall")
                      : t("messages.incomingCall");

              return (
                <div
                  key={call.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/40 dark:bg-white/5 border border-white/25 dark:border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isMissedOrDeclined
                          ? "bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400"
                          : "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {isMissedOrDeclined ? (
                        <PhoneMissed size={18} />
                      ) : isOutgoing ? (
                        <PhoneOutgoing size={18} />
                      ) : (
                        <PhoneIncoming size={18} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {call.callType === "VIDEO"
                            ? t("messages.videoCall")
                            : t("messages.voiceCall")}
                        </p>
                        <span
                          className={`text-[11px] px-1.5 py-0.5 rounded-md font-medium ${
                            isMissedOrDeclined
                              ? "bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300"
                              : "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {statusText}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        {new Date(
                          call.startedAt || call.createdAt,
                        ).toLocaleString("vi-VN")}
                        {durText ? ` · ${durText}` : ""}
                      </p>
                    </div>
                  </div>

                  {onCallBack && (
                    <button
                      onClick={() => {
                        onCallBack(call.callType || "VOICE");
                        onClose?.();
                      }}
                      className="p-2 rounded-xl bg-white/60 dark:bg-white/10 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 transition-colors shrink-0"
                      title={t("messages.callBack")}
                    >
                      {call.callType === "VIDEO" ? (
                        <Video size={16} />
                      ) : (
                        <Phone size={16} />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      </motion.div>
    </div>
  );
}

// Time formatter with i18n support
function formatTime(ts, i18n) {
  if (!ts) return "";
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;

  const lang = i18n?.language || "vi";

  try {
    const rtf = new Intl.RelativeTimeFormat(lang, {
      style: "short",
      numeric: "auto",
    });

    if (diff < 60000) return rtf.format(0, "second"); // 'now'
    if (diff < 3600000) return rtf.format(-Math.floor(diff / 60000), "minute");
    if (diff < 86400000) return rtf.format(-Math.floor(diff / 3600000), "hour");
    if (diff < 604800000)
      return rtf.format(-Math.floor(diff / 86400000), "day");
    return rtf.format(-Math.floor(diff / 604800000), "week");
  } catch (e) {
    // Fallback if RTF not available
    if (diff < 60000) return "Vừa xong";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    if (diff < 86400000)
      return d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
    if (diff < 604800000)
      return d.toLocaleDateString(lang, { weekday: "short" });
    return d.toLocaleDateString(lang);
  }
}

// Avatar component
// Conversation Item - WITH MENU
function ConversationItem({
  conv,
  currentUserId,
  isActive,
  onClick,
  online,
  onAction,
  nicknames = {},
  isArchivedView = false,
}) {
  const { t, i18n } = useTranslation();
  const other = conv.participants?.find((p) => p.userId !== currentUserId);
  const nickname =
    !conv.isGroup && other?.userId ? nicknames[other.userId] : null;
  const displayName = conv.isGroup
    ? conv.groupName
    : nickname || other?.displayName || "User";
  const avatar = other?.avatarUrl;
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    if (showMenu) {
      document.addEventListener("click", handleClick);
      return () => document.removeEventListener("click", handleClick);
    }
  }, [showMenu]);

  return (
    <div
      className={`relative flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-white/50 dark:bg-white/8 hover:bg-white/70 dark:hover:bg-white/12 transition-all border border-white/40 dark:border-white/15 group cursor-pointer ${isActive ? "bg-white/70 dark:bg-emerald-900/25 ring-1 ring-emerald-400/50" : ""}`}
    >
      <button
        onClick={onClick}
        className="flex-1 flex items-center gap-3 min-w-0"
      >
        <div className="relative shrink-0">
          {conv.isGroup ? (
            <GroupAvatar conversation={conv} size="md" />
          ) : (
            <Avatar
              src={avatar || ""}
              name={displayName}
              size="md"
              online={online}
            />
          )}
          {conv.unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
              {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 flex flex-col items-start">
          <div className="flex items-center justify-between gap-2 w-full">
            <p
              className={`font-medium truncate flex items-center gap-1 ${conv.unreadCount > 0 ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-800 dark:text-zinc-200"}`}
            >
              {conv.isPinned && (
                <Pin size={12} className="text-emerald-500 shrink-0" />
              )}
              <span className="truncate">{displayName}</span>
            </p>
            <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0 whitespace-nowrap">
              {formatTime(conv.lastMessageAt, i18n)}
            </span>
          </div>
          <p
            className={`text-sm truncate text-left w-full ${conv.unreadCount > 0 ? "text-zinc-900 dark:text-zinc-200 font-medium" : "text-zinc-600 dark:text-zinc-400"}`}
          >
            {(conv.lastMessage || t("messages.startConversation")).replace(
              /\n/g,
              " ",
            )}
          </p>
        </div>
      </button>

      {/* Menu 3 chấm */}
      <div className="relative" ref={menuRef}>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(!showMenu);
          }}
          className="p-2 rounded-full hover:bg-white/50 dark:hover:bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
        >
          <MoreVertical
            size={18}
            className="text-zinc-600 dark:text-zinc-400"
          />
        </button>

        {showMenu && (
          <div className="absolute right-0 top-10 bg-white/85 dark:bg-zinc-900/90 backdrop-blur-md rounded-2xl shadow-2xl shadow-black/20 border border-white/30 dark:border-white/10 py-1 min-w-[200px] z-50">
            <button
              onClick={() => {
                onAction?.("pin", conv.id);
                setShowMenu(false);
              }}
              className="w-full px-4 py-2 text-sm text-left hover:bg-white/50 dark:hover:bg-white/10 flex items-center gap-2 text-zinc-900 dark:text-zinc-100 transition-colors"
            >
              <Pin size={16} />
              {conv.isPinned ? t("messages.unpin") : t("messages.pin")}
            </button>

            <button
              onClick={() => {
                onAction?.("mute", conv.id);
                setShowMenu(false);
              }}
              className="w-full px-4 py-2 text-sm text-left hover:bg-white/50 dark:hover:bg-white/10 flex items-center gap-2 text-zinc-900 dark:text-zinc-100 transition-colors"
            >
              <Settings size={16} />
              {conv.isMuted ? t("messages.unmute") : t("messages.mute")}
            </button>

            <button
              onClick={() => {
                onAction?.("unread", conv.id);
                setShowMenu(false);
              }}
              className="w-full px-4 py-2 text-sm text-left hover:bg-white/50 dark:hover:bg-white/10 flex items-center gap-2 text-zinc-900 dark:text-zinc-100 transition-colors"
            >
              <Heart size={16} />
              {t("messages.markUnread")}
            </button>

            {isArchivedView || conv.isArchived ? (
              <button
                onClick={() => {
                  onAction?.("unarchive", conv.id);
                  setShowMenu(false);
                }}
                className="w-full px-4 py-2 text-sm text-left hover:bg-white/50 dark:hover:bg-white/10 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 transition-colors"
              >
                <ArchiveRestore size={16} />
                {t("messages.unarchive")}
              </button>
            ) : (
              <button
                onClick={() => {
                  onAction?.("archive", conv.id);
                  setShowMenu(false);
                }}
                className="w-full px-4 py-2 text-sm text-left hover:bg-white/50 dark:hover:bg-white/10 flex items-center gap-2 text-zinc-900 dark:text-zinc-100 transition-colors"
              >
                <Archive size={16} />
                {t("messages.archive")}
              </button>
            )}

            {!conv.isGroup && (
              <button
                onClick={() => {
                  onAction?.("nickname", conv.id);
                  setShowMenu(false);
                }}
                className="w-full px-4 py-2 text-sm text-left hover:bg-white/50 dark:hover:bg-white/10 flex items-center gap-2 text-zinc-900 dark:text-zinc-100 transition-colors"
              >
                <Tag size={16} />
                {t("messages.setNickname")}
              </button>
            )}

            {!conv.isGroup && (
              <button
                onClick={() => {
                  onAction?.("block", conv.id);
                  setShowMenu(false);
                }}
                className="w-full px-4 py-2 text-sm text-left hover:bg-red-100 dark:hover:bg-red-900/20 flex items-center gap-2 text-red-600 dark:text-red-400 transition-colors"
              >
                <Ban size={16} />
                {t("messages.blockUser")}
              </button>
            )}

            <button
              onClick={() => {
                onAction?.("delete", conv.id);
                setShowMenu(false);
              }}
              className="w-full px-4 py-2 text-sm text-left hover:bg-red-100 dark:hover:bg-red-900/20 flex items-center gap-2 text-red-600 dark:text-red-400 border-t border-white/20 dark:border-white/10 transition-colors"
            >
              <Trash2 size={16} />
              {t("messages.deleteChat")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// MAIN MESSAGES COMPONENT
// ════════════════════════════════════════════════════════════════════════════

// Keep the floating actions inside the message scroller, even after scrolling.
function positionMessageActions(list) {
  const actions = list.querySelector(
    ".message-bubble:hover > .message-actions, .message-actions[data-open]",
  );
  if (!actions || !window.matchMedia("(hover: hover)").matches) return;

  const bubble = actions.parentElement;
  const rect = bubble.getBoundingClientRect();
  const bounds = list.getBoundingClientRect();
  actions.style.maxWidth = `${list.clientWidth}px`;
  const width = actions.offsetWidth;
  const room = bubble.hasAttribute("data-own")
    ? rect.right - bounds.left
    : bounds.left + list.clientWidth - rect.left;
  const below = rect.top - bounds.top < actions.offsetHeight - 2;
  bubble.style.setProperty("--actions-width", `${width}px`);
  bubble.style.setProperty("--actions-offset", `${Math.min(0, room - width)}px`);
  bubble.toggleAttribute("data-below", below);
}

export default function Messages() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  // ── State ─────────────────────────────────────────────────────────────
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const threads = useThreads(activeConvId, messages, setMessages);
  const [touchActions, setTouchActions] = useState(null);
  const [threadConversation, setThreadConversation] = useState(null);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [history, setHistory] = useState({ first: 0, last: 0, total: 0 });
  const [paging, setPaging] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  // Attachments (multi-file, max 10)
  const { attachments, setAttachments, attachmentUploadError, uploadingFile,
    fileInputRef, handleFileSelect } = useChatAttachments();

  // Typing indicator
  const [typingUsers, setTypingUsers] = useState([]);
  const typingTimeouts = useRef({});
  const typingDebounce = useRef(null);
  const isTypingRef = useRef(false);

  // Presence
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [lastSeenMap, setLastSeenMap] = useState({});

  // UI
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editContent, setEditContent] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [reactionsModal, setReactionsModal] = useState({
    show: false,
    messageId: null,
  });
  const [groupManageModal, setGroupManageModal] = useState(false);
  const [createGroupModal, setCreateGroupModal] = useState(false);
  const [allUsers, setAllUsers] = useState([]);

  // NEW: Reply, Pin, Forward, Search, Archive, Nickname, CallHistory, BlockStatus
  const [replyingTo, setReplyingTo] = useState(null);
  const [pinnedMessage, setPinnedMessage] = useState(null);
  const [forwardModal, setForwardModal] = useState({
    show: false,
    messageId: null,
  });
  const [searchMessagesOpen, setSearchMessagesOpen] = useState(false);
  const [convTab, setConvTab] = useState("active"); // 'active' | 'archived'
  const [archivedConversations, setArchivedConversations] = useState([]);
  const [nicknames, setNicknames] = useState({});
  const [nicknameModal, setNicknameModal] = useState({
    show: false,
    targetUser: null,
  });
  const [callHistoryOpen, setCallHistoryOpen] = useState(false);
  const [blockStatus, setBlockStatus] = useState({
    isBlocked: false,
    isBlockedBy: false,
    loading: false,
  });

  // Call
  const [callState, setCallState] = useState({
    active: false,
    type: null,
    otherUser: null,
    status: "idle",
    callId: null,
  });
  const callStateRef = useRef(callState);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const searchDebounce = useRef(null);
  const isUserAtBottom = useRef(true);
  const pendingJump = useRef(null);
  const messageListRef = useRef(null);
  const messagesEndRef = useRef(null);
  const lastMessageIdRef = useRef(null);
  const callManagerRef = useRef(new CallStateManager());
  const callControlsRef = useRef(new CallControls());
  const networkRecoveryRef = useRef(new NetworkRecovery());
  const audioFocusRef = useRef(new AudioFocusManager());
  const permissionsRef = useRef(PermissionsHandler);
  const activeConvIdRef = useRef(null);
  const conversationsRef = useRef([]);

  // keep refs in sync so WS handlers can read latest value
  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  const initializeCallMedia = async (callType) => {
    try {
      const stream = await callControlsRef.current.initializeStream({
        audio: true,
        video: callType === "VIDEO",
      });
      return { stream, callType };
    } catch (error) {
      if (
        callType !== "VIDEO" ||
        !VIDEO_MEDIA_FALLBACK_ERRORS.has(error?.name)
      ) {
        throw error;
      }

      console.warn("[Call] Camera unavailable; falling back to voice:", error);
      const stream = await callControlsRef.current.initializeStream({
        audio: true,
        video: false,
      });
      return { stream, callType: "VOICE" };
    }
  };

  // ── WebSocket handlers ────────────────────────────────────────────────

  const handleChatEvent = (event) => {
    if (!event || !event.type) return;
    const { type, message, messageId, conversationId, data } = event;
    const relevantConvId = conversationId || message?.conversationId;
    if (type === "thread:revoked") {
      setConversations(prev => prev.filter(c => c.id !== relevantConvId));
      setArchivedConversations(prev => prev.filter(c => c.id !== relevantConvId));
      if (activeConvIdRef.current === relevantConvId) {
        activeConvIdRef.current = null;
        setActiveConvId(null);
        setMessages([]);
      }
      return;
    }
    if (event.threadRootId || message?.threadRootId || type.startsWith("thread:")) return;

    switch (type) {
      case "message:new": {
        if (!message) return;
        if (relevantConvId === activeConvIdRef.current) setMessages((prev) => {
          if (prev.find((m) => m.id === message.id)) return prev;
          lastMessageIdRef.current = message.id;
          return [...prev, message];
        });
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c.id === relevantConvId
              ? {
                  ...c,
                  lastMessage: message.content || "Attachment",
                  lastMessageAt: message.createdAt,
                  unreadCount:
                    relevantConvId === activeConvIdRef.current
                      ? 0
                      : (c.unreadCount || 0) + 1,
                }
              : c,
          );
          const i = updated.findIndex((c) => c.id === relevantConvId);
          if (i > 0) {
            const [moved] = updated.splice(i, 1);
            updated.unshift(moved);
          }
          return updated;
        });
        if (relevantConvId === activeConvIdRef.current) {
          chatService.markRead(relevantConvId).catch(() => {});
        }
        break;
      }
      case "edited": {
        if (message)
          setMessages((prev) =>
            prev.map((m) => (m.id === message.id ? { ...message, thread: m.thread } : m)),
          );
        break;
      }
      case "deleted": {
        const id = messageId || message?.id;
        if (id) setMessages(prev => prev.filter(m => m.id !== id).map(m =>
          m.replyToMessageId === id ? { ...m, replyToMessage: null } : m));
        break;
      }
      case "unsent": {
        const id = messageId || message?.id;
        if (!id) break;
        setMessages(prev => prev.map(m => {
          if (m.replyToMessageId === id) return { ...m, replyToMessage: { isDeletedForEveryone: true } };
          return m.id === id ? { ...message, thread: m.thread, isDeletedForEveryone: true } : m;
        }));
        setReplyingTo(prev => prev?.id === id ? null : prev);
        setPinnedMessage(prev => prev?.id === id ? null : prev);
        setConversations(prev => prev.map(c => c.id === relevantConvId &&
          Date.parse(c.lastMessageAt) === Date.parse(message?.createdAt)
            ? { ...c, lastMessage: t("messages.messageRecalled") } : c));
        break;
      }
      case "reaction": {
        if (message)
          setMessages((prev) =>
            prev.map((m) =>
              m.id === message.id ? { ...m, reactions: message.reactions } : m,
            ),
          );
        break;
      }
      case "pinned": {
        if (message) {
          setMessages((prev) =>
            prev.map((m) => (m.id === message.id ? message : m)),
          );
          setPinnedMessage(message);
        }
        break;
      }
      case "unpinned": {
        if (messageId === pinnedMessage?.id) {
          setPinnedMessage(null);
        }
        break;
      }
      case "read": {
        if (data?.userId && relevantConvId === activeConvIdRef.current) {
          setMessages((prev) =>
            prev.map((m) => ({
              ...m,
              readBy: { ...(m.readBy || {}), [data.userId]: data.readAt },
            })),
          );
        }
        break;
      }
      default:
        break;
    }

    if (type === "message:new" && relevantConvId === activeConvIdRef.current && isUserAtBottom.current) {
      requestAnimationFrame(() =>
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }),
      );
    }
  };

  const handlePresenceEvent = (event) => {
    if (!event?.userId) return;
    const { userId, online, lastSeenAt } = event;
    setOnlineUsers((prev) => {
      const next = new Set(prev);
      online ? next.add(userId) : next.delete(userId);
      return next;
    });
    if (!online && lastSeenAt)
      setLastSeenMap((prev) => ({ ...prev, [userId]: lastSeenAt }));
  };

  const handleTypingEvent = (event) => {
    if (!event?.userId || event.userId === currentUser.id) return;
    const { userId, typing } = event;
    if (typing) {
      setTypingUsers((prev) =>
        prev.includes(userId) ? prev : [...prev, userId],
      );
      clearTimeout(typingTimeouts.current[userId]);
      typingTimeouts.current[userId] = setTimeout(() => {
        setTypingUsers((prev) => prev.filter((id) => id !== userId));
      }, 3000);
    } else {
      setTypingUsers((prev) => prev.filter((id) => id !== userId));
      clearTimeout(typingTimeouts.current[userId]);
    }
  };

  const handleReconnect = async () => {
    const cid = activeConvIdRef.current;
    if (!activeConvIdRef.current || !lastMessageIdRef.current) return;
    try {
      let cursor = lastMessageIdRef.current;
      const missed = [];
      while (cursor) {
        const { data } = await chatService.getMessagesAfter(cid, cursor, 100);
        if (activeConvIdRef.current !== cid) return;
        missed.push(...data.content);
        const next = data.content.at(-1)?.id;
        if (data.content.length < 100 || next === cursor) break;
        cursor = next;
      }
      if (missed.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const newMsgs = missed.filter((m) => !existingIds.has(m.id));
          if (newMsgs.length === 0) return prev;
          const updated = [...prev, ...newMsgs];
          lastMessageIdRef.current = updated[updated.length - 1]?.id;
          return updated;
        });
      }
    } catch (e) {
      console.error("[Messages] sync missed messages failed:", e);
    }
  };

  const handleCallEvent = async (notification) => {
    if (!notification) return;

    if (notification.type === "message:new") {
      const { conversationId, message } = notification;
      const isActive = conversationId === activeConvIdRef.current;
      const isMe = message?.senderId === currentUser.id;

      if (isActive && message) {
        setMessages((prev) =>
          prev.some((m) => m.id === message.id) ? prev : [...prev, message],
        );
        if (!isMe) chatService.markRead(conversationId).catch(() => {});
      }

      if (message) {
        if (!conversationsRef.current.some((c) => c.id === conversationId)) {
          loadConversations();
        } else {
          setConversations((prev) => {
            const conv = prev.find((c) => c.id === conversationId);
            if (!conv) return prev;
            const updated = {
              ...conv,
              lastMessage: message.content || "Attachment",
              lastMessageAt: message.createdAt,
              unreadCount: isActive || isMe ? 0 : (conv.unreadCount || 0) + 1,
            };
            return [updated, ...prev.filter((c) => c.id !== conversationId)];
          });
        }
      }
      return;
    }

    if (notification.type === "call:incoming") {
      const data = notification.callData || notification;
      const incomingCallId = data.id || data.callId;
      if (!incomingCallId) {
        console.error("[Call] Incoming call notification is missing a call ID");
        return;
      }

      const incomingType = data.type || data.callType || "VOICE";
      if (callControlsRef.current) {
        callControlsRef.current._callType = incomingType;
      }
      setCallState({
        active: true,
        type: incomingType,
        otherUser: {
          userId: data.initiator || data.callerId,
          displayName: data.initiatorName || data.callerName,
          avatarUrl: data.initiatorAvatar || data.callerAvatar,
        },
        status: "incoming",
        callId: incomingCallId,
      });
      try {
        callManagerRef.current?.receiveCall(
          incomingCallId,
          incomingType,
          data.initiator || data.callerId,
          data.receiver || data.calleeId || currentUser.id,
        );
      } catch (error) {
        console.error("[Call] Failed to register incoming call:", error);
      }
      return;
    }
    if (notification.type === "call:accepted") {
      const callId =
        notification.callId || notification.id || callStateRef.current.callId;
      if (!callId) {
        console.error("[Call] Accepted notification is missing a call ID");
        return;
      }

      try {
        callManagerRef.current?.acceptCall();
      } catch (error) {
        console.warn("[Call] Could not transition caller to CONNECTING:", error);
      }
      setCallState((prev) => ({ ...prev, status: "connecting" }));
      try {
        const callType = callControlsRef.current?._callType || "VOICE";
        let stream = callControlsRef.current?.localStream;
        if (!stream) {
          const media = await initializeCallMedia(callType);
          stream = media.stream;
          callControlsRef.current._callType = media.callType;
          setCallState((prev) => ({ ...prev, type: media.callType }));
          setLocalStream(stream);
        }
        await callControlsRef.current?.initializePeerConnection();
        callControlsRef.current?.on("ice:candidate", (c) =>
          websocketService.sendMessage(
            "/app/call/" + callId + "/ice-candidate",
            {
              candidate: c.candidate,
              sdpMid: c.sdpMid,
              sdpMLineIndex: c.sdpMLineIndex,
            },
          ),
        );
        callControlsRef.current?.on("track:received", (e) =>
          setRemoteStream(e.streams?.[0] || new MediaStream([e.track])),
        );
        callControlsRef.current?.on("connection:state_changed", ({ state }) => {
          if (state === "connected") {
            setCallState((prev) => ({ ...prev, status: "connected" }));
            try {
              callManagerRef.current?.setConnected();
            } catch {}
          } else if (state === "failed" || state === "disconnected")
            setCallState((prev) => ({ ...prev, status: "failed" }));
        });
        const offer = await callControlsRef.current?.createOffer();
        websocketService.sendMessage("/app/call/" + callId + "/offer", {
          type: offer.type,
          sdp: offer.sdp,
        });
      } catch (e) {
        console.error("[Call] create offer error:", e);
        alert(t("messages.callError") + ": " + (e?.message || t("common.error")));
      }
      return;
    }
    if (notification.type === "offer") {
      try {
        const callId = notification.callId;
        if (!callControlsRef.current?.peerConnection) {
          const callType = callControlsRef.current?._callType || "VOICE";
          const media = await initializeCallMedia(callType);
          callControlsRef.current._callType = media.callType;
          setCallState((prev) => ({ ...prev, type: media.callType }));
          setLocalStream(media.stream);
          await callControlsRef.current?.initializePeerConnection();
          callControlsRef.current?.on("ice:candidate", (c) =>
            websocketService.sendMessage(
              "/app/call/" + callId + "/ice-candidate",
              {
                candidate: c.candidate,
                sdpMid: c.sdpMid,
                sdpMLineIndex: c.sdpMLineIndex,
              },
            ),
          );
          callControlsRef.current?.on("track:received", (e) =>
            setRemoteStream(e.streams?.[0] || new MediaStream([e.track])),
          );
          callControlsRef.current?.on(
            "connection:state_changed",
            ({ state }) => {
              if (state === "connected") {
                setCallState((prev) => ({ ...prev, status: "connected" }));
                try {
                  callManagerRef.current?.setConnected();
                } catch {}
              } else if (state === "failed" || state === "disconnected")
                setCallState((prev) => ({ ...prev, status: "failed" }));
            },
          );
        }
        await callControlsRef.current?.setRemoteDescription({
          type: notification.sdp.type,
          sdp: notification.sdp.sdp,
        });
        const answer = await callControlsRef.current?.createAnswer();
        websocketService.sendMessage("/app/call/" + callId + "/answer", {
          type: answer.type,
          sdp: answer.sdp,
        });
        setCallState((prev) => ({ ...prev, status: "connecting" }));
      } catch (e) {
        console.error("[Call] handle offer error:", e);
        alert(t("messages.callError") + ": " + (e?.message || t("common.error")));
      }
      return;
    }
    if (notification.type === "answer") {
      try {
        await callControlsRef.current?.setRemoteDescription({
          type: notification.sdp.type,
          sdp: notification.sdp.sdp,
        });
      } catch {}
      return;
    }
    if (notification.type === "ice-candidate") {
      try {
        if (notification.candidate?.candidate)
          await callControlsRef.current?.addIceCandidate(
            notification.candidate,
          );
      } catch {}
      return;
    }
    if (notification.type === "call:rejected") {
      cleanupCall();
      return;
    }
    if (notification.type === "call:ended") {
      cleanupCall();
    }
  };

  // ── WebSocket setup ───────────────────────────────────────────────────

  useEffect(() => {
    if (!currentUser?.id) return;
    websocketService.connect(currentUser.id);
    websocketService.addListener("message", handleChatEvent);
    websocketService.addListener("presence", handlePresenceEvent);
    websocketService.addListener("call", handleCallEvent);
    const removeReconnect = websocketService.onReconnect(handleReconnect);
    return () => {
      websocketService.removeListener("message", handleChatEvent);
      websocketService.removeListener("presence", handlePresenceEvent);
      websocketService.removeListener("call", handleCallEvent);
      removeReconnect();
      try {
        callManagerRef.current?.removeAllListeners();
        callControlsRef.current?.close();
      } catch {}
    };
  }, [currentUser?.id]);

  // Typing subscription per conversation
  useEffect(() => {
    if (!activeConvId) return;
    websocketService.subscribeTyping(activeConvId, handleTypingEvent);
    return () => websocketService.unsubscribeTyping(activeConvId);
  }, [activeConvId]);

  // ── Init ──────────────────────────────────────────────────────────────

  useEffect(() => {
    loadConversations();
    loadAllUsers();
  }, []);

  useEffect(() => {
    if (!isUserAtBottom.current || pendingJump.current) return;
    const timer = setTimeout(() => {
      if (isUserAtBottom.current && !pendingJump.current)
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 50);
    return () => clearTimeout(timer);
  }, [messages.length]);

  // ── Data loaders ──────────────────────────────────────────────────────

  const loadAllUsers = async () => {
    try {
      const res = await userService.getAllUsers(0, 100);
      setAllUsers(res?.content ?? res?.data ?? res ?? []);
    } catch {}
  };

  const loadConversations = async () => {
    setLoadingConvs(true);
    try {
      const [activeRes, archivedRes] = await Promise.allSettled([
        chatService.getConversations(0, 50, false),
        chatService.getConversations(0, 50, true),
      ]);
      const convList =
        activeRes.status === "fulfilled"
          ? (activeRes.value?.data?.content ?? activeRes.value?.content ?? [])
          : [];
      const archList =
        archivedRes.status === "fulfilled"
          ? (archivedRes.value?.data?.content ??
            archivedRes.value?.content ??
            [])
          : [];
      setConversations(convList);
      setArchivedConversations(archList);

      const allConvs = [...convList, ...archList];
      const userIds = [
        ...new Set(
          allConvs
            .flatMap((c) => c.participants?.map((p) => p.userId) ?? [])
            .filter((id) => id !== currentUser.id),
        ),
      ];
      if (userIds.length > 0) {
        try {
          const presence = await chatService.getPresence(userIds);
          const list = presence?.data ?? presence ?? [];
          const nextOnline = new Set();
          const nextSeen = {};
          list.forEach((p) => {
            if (p.online) nextOnline.add(p.userId);
            if (p.lastSeenAt) nextSeen[p.userId] = p.lastSeenAt;
          });
          setOnlineUsers(nextOnline);
          setLastSeenMap(nextSeen);
        } catch {}
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingConvs(false);
    }
  };

  const refreshBlockAndNickname = async (conv) => {
    if (!conv) {
      setBlockStatus({ isBlocked: false, isBlockedBy: false, loading: false });
      return;
    }
    // Load nicknames for other participants in conversation
    const otherParticipants = (conv.participants || []).filter(
      (p) => p.userId !== currentUser.id,
    );
    otherParticipants.forEach(async (p) => {
      try {
        const res = await nicknameService.getNickname(p.userId);
        const nick = res?.data ?? res;
        if (typeof nick === "string" && nick.trim()) {
          setNicknames((prev) => ({ ...prev, [p.userId]: nick.trim() }));
        }
      } catch {}
    });

    // Check block status for 1-1 conversations
    if (!conv.isGroup && otherParticipants[0]?.userId) {
      setBlockStatus((prev) => ({ ...prev, loading: true }));
      try {
        const res = await chatService.checkBlockStatus(
          otherParticipants[0].userId,
        );
        const data = res?.data ?? res ?? {};
        setBlockStatus({
          isBlocked: Boolean(data.isBlocked ?? data.blocked),
          isBlockedBy: Boolean(data.isBlockedBy ?? data.blockedBy),
          loading: false,
        });
      } catch {
        setBlockStatus({
          isBlocked: false,
          isBlockedBy: false,
          loading: false,
        });
      }
    } else {
      setBlockStatus({ isBlocked: false, isBlockedBy: false, loading: false });
    }
  };

  const openConversation = async (convId, fallback) => {
    threads.select(null);
    pendingJump.current = null;
    setThreadConversation(fallback || null);
    setTouchActions(null);
    activeConvIdRef.current = convId;
    lastMessageIdRef.current = null;
    setActiveConvId(convId);
    setHistory({ first: 0, last: 0, total: 0 });
    setMessages([]);
    setTypingUsers([]);
    setAttachments([]);
    setPinnedMessage(null);
    setReplyingTo(null);
    setLoadingMsgs(true);
    isUserAtBottom.current = true;
    const conv =
      conversations.find((c) => c.id === convId) ||
      archivedConversations.find((c) => c.id === convId) || fallback;
    refreshBlockAndNickname(conv);
    try {
      const res = await chatService.getMessages(convId, 0, 100, { latest: true });
      if (activeConvIdRef.current !== convId) return;
      let { number: first, content: msgs } = res.data;
      if (first > 0 && msgs.length < 30) {
        const previous = await chatService.getMessages(convId, first - 1, 100);
        if (activeConvIdRef.current !== convId) return;
        first -= 1;
        msgs = [...previous.data.content, ...msgs];
      }
      setHistory({ first, last: res.data.number, total: res.data.totalPages });
      setMessages(incoming => {
        const byId = new Map([...msgs, ...incoming].map(row => [row.id, row]));
        return [...byId.values()];
      });
      if (msgs.length > 0) lastMessageIdRef.current = msgs[msgs.length - 1].id;
      setTimeout(
        () => { if (!pendingJump.current && activeConvIdRef.current === convId && isUserAtBottom.current) messagesEndRef.current?.scrollIntoView({ behavior: "instant" }); },
        50,
      );
      await chatService.markRead(convId);
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
      );
      setArchivedConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
      );
    } catch (e) {
      console.error(e);
    } finally {
      if (activeConvIdRef.current === convId) setLoadingMsgs(false);
    }
  };

  // ── Attachments ───────────────────────────────────────────────────────

  const removeAttachment = (idx) =>
    setAttachments((prev) => prev.filter((_, i) => i !== idx));

  // ── Send message ──────────────────────────────────────────────────────

  const handleSend = async (e) => {
    e?.preventDefault();
    const hasContent = input.trim();
    const readyAtts = attachments.filter((a) => !a.uploading);
    if ((!hasContent && readyAtts.length === 0) || !activeConvId || sending)
      return;
    setSending(true);
    const text = input.trim();
    setInput("");
    setAttachments([]);
    if (isTypingRef.current) {
      websocketService.sendTyping(activeConvId, false);
      isTypingRef.current = false;
    }
    try {
      const payload = chatPayload(text, readyAtts, replyingTo);
      const res = await chatService.sendMessage(activeConvId, payload);
      const msg = res?.data ?? res;
      if (activeConvId !== activeConvIdRef.current) return;
      setMessages((prev) => {
        if (prev.find((m) => m.id === msg.id)) return prev;
        lastMessageIdRef.current = msg.id;
        return [...prev, msg];
      });
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.id === activeConvId
            ? {
                ...c,
                lastMessage:
                  text ||
                  t("messages.attachmentLabel", { defaultValue: "File" }),
                lastMessageAt: new Date().toISOString(),
              }
            : c,
        );
        const i = updated.findIndex((c) => c.id === activeConvId);
        if (i > 0) {
          const [moved] = updated.splice(i, 1);
          updated.unshift(moved);
        }
        return updated;
      });
      setReplyingTo(null);
    } catch (e) {
      console.error(e);
      setInput(text);
      setAttachments(readyAtts);
    } finally {
      setSending(false);
    }
  };

  // ── Typing ────────────────────────────────────────────────────────────

  const handleInputChange = (e) => {
    setInput(e.target.value);
    if (!activeConvId) return;
    if (!isTypingRef.current) {
      websocketService.sendTyping(activeConvId, true);
      isTypingRef.current = true;
    }
    clearTimeout(typingDebounce.current);
    typingDebounce.current = setTimeout(() => {
      websocketService.sendTyping(activeConvId, false);
      isTypingRef.current = false;
    }, 3000);
  };

  // ── Reactions ─────────────────────────────────────────────────────────

  const handleAddReaction = async (emoji) => {
    if (!reactionsModal.messageId) return;
    try {
      const res = await chatService.addReaction(
        activeConvId,
        reactionsModal.messageId,
        emoji,
      );
      const updated = res?.data ?? res;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === reactionsModal.messageId
            ? { ...m, reactions: updated.reactions }
            : m,
        ),
      );
      setReactionsModal({ show: false, messageId: null });
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveReaction = async (messageId) => {
    try {
      const res = await chatService.removeReaction(activeConvId, messageId);
      const updated = res?.data ?? res;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, reactions: updated.reactions } : m,
        ),
      );
    } catch (e) {
      console.error(e);
    }
  };

  // ── Edit & Delete ─────────────────────────────────────────────────────

  const handleEditMessage = (msg) => {
    setEditingMessageId(msg.id);
    setEditContent(msg.content);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim() || !activeConvId) return;
    setEditLoading(true);
    try {
      const res = await chatService.editMessage(
        activeConvId,
        editingMessageId,
        editContent,
      );
      setMessages((prev) =>
        prev.map((m) => (m.id === editingMessageId ? { ...(res?.data ?? res), thread: m.thread } : m)),
      );
      setEditingMessageId(null);
      setEditContent("");
    } catch {
      alert(t("common.error"));
    } finally {
      setEditLoading(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm(t("messages.confirmDelete"))) return;
    try {
      await chatService.deleteMessage(activeConvId, messageId);
      setMessages((prev) => prev.flatMap(m => {
        if (m.id !== messageId) return [m];
        return m.thread ? [{ ...m, isDeletedForEveryone: true, content: null, attachments: [] }] : [];
      }));
    } catch {
      alert(t("common.error"));
    }
  };

  const handleUnsendMessage = async (messageId) => {
    if (!window.confirm(t("messages.confirmUnsend"))) return;
    try {
      await chatService.unsendMessage(activeConvId, messageId);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                isDeletedForEveryone: true,
                content: t("messages.messageRecalled"),
                attachments: [],
              }
            : m,
        ),
      );
    } catch {
      alert(t("common.error"));
    }
  };

  // ── Pin message ──────────────────────────────────────────────────────

  const handlePinMessage = async (messageId) => {
    try {
      await chatService.pinMessage(activeConvId, messageId);
      const msg = messages.find((m) => m.id === messageId);
      if (msg) setPinnedMessage(msg);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUnpinMessage = async () => {
    if (!pinnedMessage) return;
    try {
      await chatService.unpinMessage(activeConvId, pinnedMessage.id);
      setPinnedMessage(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleScrollToPin = () => {
    if (!pinnedMessage) return;
    const element = document.getElementById(`msg-${pinnedMessage.id}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
      element.classList.add("animate-pulse");
      setTimeout(() => element.classList.remove("animate-pulse"), 2000);
    }
  };

  // ── Forward message ──────────────────────────────────────────────────

  const handleForwardMessage = async (targetConvIds) => {
    if (!forwardModal.messageId || targetConvIds.length === 0) return;
    try {
      await chatService.forwardMessage(
        activeConvId,
        forwardModal.messageId,
        targetConvIds,
      );
      alert(t("messages.forwardSuccess"));
      setForwardModal({ show: false, messageId: null });
    } catch (e) {
      console.error(e);
      alert(t("common.error"));
    }
  };

  // ── Search messages ──────────────────────────────────────────────────

  const loadMainPage = async (page, anchor) => {
    const cid = activeConvId;
    setPaging(true);
    try {
      const { data } = await chatService.getMessages(cid, page, 100, { anchor });
      if (cid !== activeConvIdRef.current) return;
      const list = messageListRef.current;
      const prior = list.scrollHeight - list.scrollTop;
      const latest = data.content.at(-1);
      if (anchor) {
        setMessages(data.content);
        setHistory({ first: data.number, last: data.number, total: data.totalPages });
      } else {
        setMessages(prev => {
          const byId = new Map([...prev, ...data.content].map(row => [row.id, row]));
          return [...byId.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));
        });
        setHistory(prev => ({ first: Math.min(prev.first, page), last: Math.max(prev.last, page), total: data.totalPages }));
      }
      if (latest && data.last) lastMessageIdRef.current = latest.id;
      if (!anchor && page < history.first) requestAnimationFrame(() => {
        if (list === messageListRef.current) list.scrollTop = list.scrollHeight - prior;
      });
    } catch (error) {
      console.error(error);
    } finally { setPaging(false); }
  };

  const handleSelectSearchResult = async (msg) => {
    pendingJump.current = msg.id;
    isUserAtBottom.current = false;
    const find = () => document.getElementById(`msg-${msg.id}`);
    if (!find()) await loadMainPage(0, msg.id);
    requestAnimationFrame(() => {
      if (pendingJump.current !== msg.id) return;
      pendingJump.current = null;
      const element = find();
      if (!element) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      element.scrollIntoView({ behavior: reduce || history.total > 1 ? "instant" : "smooth", block: "center" });
      element.classList.add("bg-emerald-500/15", "rounded-xl");
      setTimeout(() => element.classList.remove("bg-emerald-500/15"), 1600);
    });
  };

  // ── Clear conversation ──────────────────────────────────────────────

  const handleClearConversation = async (convId) => {
    if (!window.confirm(t("messages.confirmClear"))) return;
    try {
      await chatService.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (e) {
      console.error(e);
      alert(t("common.error"));
    }
  };

  // ── Search ────────────────────────────────────────────────────────────

  const handleSearchChange = (val) => {
    setSearchQ(val);
    clearTimeout(searchDebounce.current);
    if (!val.trim()) {
      setSearchResults([]);
      return;
    }
    searchDebounce.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await userService.searchUsers(val);
        setSearchResults(Array.isArray(res) ? res : (res?.data ?? []));
      } catch {
      } finally {
        setSearching(false);
      }
    }, 400);
  };

  const startChat = async (uid) => {
    setSearchQ("");
    setSearchResults([]);
    try {
      const res = await chatService.startConversation(uid);
      const conv = res?.data ?? res;
      setConversations((prev) => [
        conv,
        ...prev.filter((c) => c.id !== conv.id),
      ]);
      openConversation(conv.id);
    } catch (e) {
      console.error(e);
    }
  };

  // ── Conversation actions ──────────────────────────────────────────────

  const handleConversationAction = async (action, convId) => {
    const allList = [...conversations, ...archivedConversations];
    const targetConv = allList.find((x) => x.id === convId);
    try {
      switch (action) {
        case "pin": {
          if (targetConv?.isPinned) await chatService.unpinConversation(convId);
          else await chatService.pinConversation(convId);
          loadConversations();
          break;
        }
        case "mute": {
          if (targetConv?.isMuted) await chatService.unmuteConversation(convId);
          else await chatService.muteConversation(convId);
          loadConversations();
          break;
        }
        case "unread": {
          await chatService.markAsUnread(convId);
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, unreadCount: 1 } : c)),
          );
          setArchivedConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, unreadCount: 1 } : c)),
          );
          break;
        }
        case "archive": {
          await chatService.archiveConversation(convId);
          if (activeConvId === convId) {
            setActiveConvId(null);
            setMessages([]);
          }
          loadConversations();
          break;
        }
        case "unarchive": {
          await chatService.unarchiveConversation(convId);
          loadConversations();
          break;
        }
        case "nickname": {
          const other = targetConv?.participants?.find(
            (p) => p.userId !== currentUser.id,
          );
          if (other) setNicknameModal({ show: true, targetUser: other });
          break;
        }
        case "block": {
          const other = targetConv?.participants?.find(
            (p) => p.userId !== currentUser.id,
          );
          if (
            other &&
            window.confirm(
              t("messages.confirmBlock") + " " + other.displayName + "?",
            )
          ) {
            await chatService.blockUser(other.userId);
            if (activeConvId === convId) {
              setBlockStatus({
                isBlocked: true,
                isBlockedBy: blockStatus.isBlockedBy,
                loading: false,
              });
            }
          }
          break;
        }
        case "delete":
          await handleClearConversation(convId);
          break;
        default:
          break;
      }
    } catch (e) {
      console.error(e);
      alert(t("common.error"));
    }
  };

  const handleUnblockActiveUser = async () => {
    if (!otherUser?.userId) return;
    try {
      await chatService.unblockUser(otherUser.userId);
      setBlockStatus((prev) => ({ ...prev, isBlocked: false }));
    } catch (e) {
      console.error(e);
      alert(t("common.error"));
    }
  };

  // ── Call ──────────────────────────────────────────────────────────────

  const cleanupCall = () => {
    try {
      callManagerRef.current?.endCall();
    } catch {}
    callControlsRef.current?.close();
    setLocalStream(null);
    setRemoteStream(null);
    setCallState({
      active: false,
      type: null,
      otherUser: null,
      status: "idle",
      callId: null,
    });
  };

  const handleInitiateCall = async (callType = "VOICE") => {
    try {
      if (!otherUser || !activeConvId) return;
      const media = await initializeCallMedia(callType);
      const actualCallType = media.callType;
      setLocalStream(media.stream);
      callControlsRef.current._callType = actualCallType;

      const response = await chatService.initiateCall(
        activeConvId,
        otherUser.userId,
        actualCallType,
      );
      const callData = response?.data?.data || {};
      callManagerRef.current?.initiateCall(
        callData.id || "call_" + Date.now(),
        actualCallType,
        currentUser.id,
        otherUser.userId,
      );
      setCallState({
        active: true,
        type: actualCallType,
        otherUser: {
          userId: otherUser.userId,
          displayName: otherUser.displayName,
          avatarUrl: otherUser.avatarUrl,
        },
        status: "calling",
        callId: callData.id,
      });
    } catch (error) {
      callControlsRef.current?.close();
      setLocalStream(null);
      alert(
        t("messages.callError") +
          ": " +
          (error?.response?.data?.message || error.message),
      );
    }
  };

  const handleAcceptCall = async () => {
    try {
      if (!callState.callId) return;
      const callType = callState.type || "VOICE";
      const media = await initializeCallMedia(callType);
      callControlsRef.current._callType = media.callType;
      setLocalStream(media.stream);
      await callControlsRef.current?.initializePeerConnection();
      callControlsRef.current?.on("ice:candidate", (c) =>
        websocketService.sendMessage(
          "/app/call/" + callState.callId + "/ice-candidate",
          {
            candidate: c.candidate,
            sdpMid: c.sdpMid,
            sdpMLineIndex: c.sdpMLineIndex,
          },
        ),
      );
      callControlsRef.current?.on("track:received", (e) =>
        setRemoteStream(e.streams?.[0] || new MediaStream([e.track])),
      );
      callControlsRef.current?.on("connection:state_changed", ({ state }) => {
        if (state === "connected") {
          setCallState((prev) => ({ ...prev, status: "connected" }));
          try {
            callManagerRef.current?.setConnected();
          } catch {}
        } else if (state === "failed" || state === "disconnected")
          setCallState((prev) => ({ ...prev, status: "failed" }));
      });
      await chatService.updateCallStatus(callState.callId, "ACCEPTED");
      callManagerRef.current?.acceptCall();
      setCallState((prev) => ({
        ...prev,
        type: media.callType,
        status: "accepted",
      }));
    } catch (error) {
      console.error("Failed to accept call:", error);
      alert(
        t("messages.callError") +
          ": " +
          (error?.response?.data?.message || error?.message || t("common.error")),
      );
    }
  };

  const handleDeclineCall = async () => {
    try {
      if (callState.callId)
        await chatService.updateCallStatus(callState.callId, "DECLINED");
    } catch {}
    cleanupCall();
  };
  const handleEndCall = async () => {
    try {
      if (callState.callId)
        await chatService.updateCallStatus(callState.callId, "ENDED");
    } catch {}
    cleanupCall();
  };
  const handleMuteToggle = async () => {
    try {
      await callControlsRef.current?.toggleMute();
      return callControlsRef.current?.isMuted || false;
    } catch {
      return false;
    }
  };
  const handleVideoToggle = async () => {
    try {
      await callControlsRef.current?.toggleVideo();
      return callControlsRef.current?.isVideoEnabled || false;
    } catch {
      return false;
    }
  };
  const handleSwitchCamera = async () => {
    try {
      await callControlsRef.current?.switchCamera();
    } catch {}
  };
  const handleSpeakerToggle = async () => {
    try {
      await callControlsRef.current?.toggleSpeaker();
      return callControlsRef.current?.isSpeakerOn || false;
    } catch {
      return false;
    }
  };
  const handlePiPToggle = async (videoElement) => {
    try {
      await callControlsRef.current?.enablePictureInPicture(videoElement);
    } catch {}
  };

  // ── Derived values ────────────────────────────────────────────────────

  const activeConv =
    conversations.find((c) => c.id === activeConvId) ||
    archivedConversations.find((c) => c.id === activeConvId) || threadConversation;
  const otherUser = activeConv?.participants?.find(
    (p) => p.userId !== currentUser.id,
  );
  const otherNickname =
    !activeConv?.isGroup && otherUser?.userId
      ? nicknames[otherUser.userId]
      : null;
  const isOnline = onlineUsers.has(otherUser?.userId);
  const otherLastSeen = lastSeenMap[otherUser?.userId];
  const isChatBlocked =
    !activeConv?.isGroup && (blockStatus.isBlocked || blockStatus.isBlockedBy);

  const currentTabList =
    convTab === "archived" ? archivedConversations : conversations;
  const filteredConversations = searchQ.trim()
    ? currentTabList.filter((c) => {
        const o = c.participants?.find((p) => p.userId !== currentUser.id);
        const nick = !c.isGroup && o?.userId ? nicknames[o.userId] : null;
        const name = c.isGroup ? c.groupName : nick || o?.displayName || "User";
        return name.toLowerCase().includes(searchQ.toLowerCase());
      })
    : currentTabList;

  const myMessages = messages.filter((m) => m.senderId === currentUser.id);
  const lastMyMsg = myMessages[myMessages.length - 1];
  const isLastMsgRead = lastMyMsg?.readBy
    ? Object.keys(lastMyMsg.readBy).some((uid) => uid !== currentUser.id)
    : false;

  const getPresenceLabel = () => {
    if (activeConv?.isGroup)
      return (
        (activeConv.participants?.length || 0) + " " + t("messages.members")
      );
    if (isOnline) return t("messages.online");
    if (otherLastSeen) {
      const diff = Date.now() - new Date(otherLastSeen);
      if (diff < 60000) return t("messages.justActive");
      if (diff < 3600000)
        return t("messages.activeAgo") + " " + Math.floor(diff / 60000) + "m";
      if (diff < 86400000)
        return t("messages.activeAgo") + " " + Math.floor(diff / 3600000) + "h";
      return t("messages.activeAgo") + " " + Math.floor(diff / 86400000) + "d";
    }
    return t("messages.offline");
  };

  const openThread = (root, conversation) => {
    if (conversation && conversation.id !== activeConvId) openConversation(conversation.id, conversation);
    setTouchActions(null);
    threads.select(root);
  };

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="relative flex h-full max-h-full min-h-0 gap-4 md:pl-4 overflow-hidden">
      {/* Sidebar - Floating Glass Card */}
      <div className={`w-full min-[980px]:w-72 lg:w-80 flex-col backdrop-blur-xl rounded-3xl overflow-hidden shrink-0 border border-white/30 dark:border-white/10 shadow-lg shadow-black/5 ${activeConvId ? "hidden min-[980px]:flex" : "flex"}`}>
        <div className="p-4 border-b border-white/30 dark:border-white/10 shrink-0">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
              {t("nav.messages")}
            </h1>
            <button
              onClick={() => setCreateGroupModal(true)}
              className="p-2 rounded-full hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
              title={t("messages.createGroup")}
            >
              <Plus size={20} className="text-zinc-700 dark:text-zinc-300" />
            </button>
          </div>
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <input
              value={searchQ}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t("messages.searchOrStart")}
              className="w-full pl-9 pr-4 py-2.5 bg-white/50 dark:bg-white/5 rounded-full text-sm outline-none focus:ring-2 focus:ring-emerald-400/60 text-zinc-900 dark:text-zinc-100 border border-white/20 dark:border-white/10 transition-all"
            />
          </div>

          <button onClick={() => setConvTab(convTab === "threads" ? "active" : "threads")}
            aria-label={t("threads.title")} aria-pressed={convTab === "threads"}
            className="mt-3 flex items-center gap-2 w-full px-3 py-2 rounded-xl text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 aria-pressed:bg-emerald-500/15">
            <MessagesSquare size={20} strokeWidth={1.75} />{t("threads.title")}
            {threads.unread && <span title={t("threads.unread")} className="ml-auto rounded-full bg-emerald-500 w-2 h-2" />}
          </button>
          {/* Tabs: Tất cả / Đã lưu trữ */}
          <div className="flex gap-1.5 mt-3 p-1 bg-white/40 dark:bg-white/5 rounded-2xl border border-white/25 dark:border-white/10">
            <button
              onClick={() => setConvTab("active")}
              className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold transition-all ${
                convTab === "active"
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow"
                  : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
              }`}
            >
              {t("messages.allChatsTab")}
            </button>
            <button
              onClick={() => setConvTab("archived")}
              className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                convTab === "archived"
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow"
                  : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
              }`}
            >
              <Archive size={13} />
              <span>{t("messages.archivedTab")}</span>
              {archivedConversations.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${convTab === "archived" ? "bg-white/25 text-white" : "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"}`}
                >
                  {archivedConversations.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {convTab === "threads" ? (
          <ThreadList uid={currentUser.id} revision={threads.revision} onOpen={openThread} selected={threads.selected?.id} />
        ) : <>
        {searchQ.trim() && searchResults.length > 0 && (
          <div className="border-b border-white/30 dark:border-white/10">
            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-400 px-4 py-2">
              {t("messages.users")}
            </p>
            {searchResults.map((u) => (
              <button
                key={u.id}
                onClick={() => startChat(u.id)}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-white/40 dark:hover:bg-white/10 transition-colors"
              >
                <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                <div className="flex-1 text-left min-w-0">
                  <p className="font-medium text-zinc-900 dark:text-white text-sm truncate">
                    {u.displayName}
                  </p>
                  <p className="text-xs text-zinc-500 truncate">
                    @{u.username}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0">
          {loadingConvs && (
            <div className="flex justify-center py-8">
              <Loader2 size={24} className="animate-spin text-emerald-600" />
            </div>
          )}
          {!loadingConvs && filteredConversations.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              {convTab === "archived" ? (
                <Archive
                  size={42}
                  className="text-zinc-400 dark:text-zinc-600 mb-3"
                />
              ) : (
                <MessageCircle
                  size={48}
                  className="text-zinc-300 dark:text-zinc-700 mb-3"
                />
              )}
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {convTab === "archived"
                  ? t("messages.noArchivedConversations")
                  : t("messages.noMessages")}
              </p>
            </div>
          )}
          {filteredConversations.map((c) => (
            <ConversationItem
              key={c.id}
              conv={c}
              currentUserId={currentUser.id}
              isActive={c.id === activeConvId}
              onClick={() => openConversation(c.id)}
              online={
                !c.isGroup &&
                onlineUsers.has(
                  c.participants?.find((p) => p.userId !== currentUser.id)
                    ?.userId,
                )
              }
              nicknames={nicknames}
              isArchivedView={convTab === "archived"}
              onAction={handleConversationAction}
            />
          ))}
        </div>
        </>}
      </div>

      {/* Chat area - Floating Glass Card */}
      <div className={`min-w-0 flex-1 flex-col backdrop-blur-xl rounded-3xl overflow-hidden border border-white/30 dark:border-white/10 shadow-lg shadow-black/5 min-h-0 ${activeConvId ? "flex" : "hidden min-[980px]:flex"}`}>
        {!activeConvId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <MessageCircle
              size={96}
              className="text-zinc-200 dark:text-zinc-700 mb-6"
            />
            <h2 className="text-4xl font-bold text-zinc-700 dark:text-zinc-300 mb-4">
              {t("messages.selectChat")}
            </h2>
            <p className="text-lg text-zinc-500 dark:text-zinc-400">
              {t("messages.startChatDesc")}
            </p>
          </div>
        ) : (
          <>
            {/* Pinned Message Bar */}
            {pinnedMessage && (
              <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl px-4 lg:px-8 py-2 flex items-center justify-between gap-3 border-b border-white/20 dark:border-white/10 sticky top-0 z-20 shrink-0">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Pin size={16} className="text-emerald-600 shrink-0" />
                  <span className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                    {t("messages.pinnedMsg")}:
                  </span>
                  <span className="text-sm text-zinc-700 dark:text-zinc-300 truncate flex-1">
                    {pinnedMessage.content?.substring(0, 50)}...
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={handleScrollToPin}
                    className="px-2 py-1 text-xs font-medium text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 rounded-lg transition-colors"
                  >
                    {t("common.view")}
                  </button>
                  <button
                    onClick={handleUnpinMessage}
                    className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded transition-colors"
                  >
                    <X size={16} className="text-red-600" />
                  </button>
                </div>
              </div>
            )}

            {/* Header */}
            <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-b border-white/20 dark:border-white/10 px-2 xl:px-4 py-3 flex items-center justify-between sticky top-0 z-10 shrink-0">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <button className="min-[980px]:hidden p-1 text-zinc-700 dark:text-zinc-200"
                  title={t("threads.backToList")} onClick={() => { threads.select(null); setActiveConvId(null); }}>
                  <ArrowLeft size={20} />
                </button>
                {activeConv?.isGroup ? (
                  <GroupAvatar conversation={activeConv} size="md" />
                ) : (
                  <Avatar
                    src={otherUser?.avatarUrl || ""}
                    name={otherNickname || otherUser?.displayName}
                    size="md"
                    online={isOnline}
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {activeConv?.isGroup
                        ? activeConv?.groupName
                        : otherNickname || otherUser?.displayName || "User"}
                    </p>
                    {otherNickname && otherUser?.displayName && (
                      <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        ({otherUser.displayName})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {getPresenceLabel()}
                  </p>
                </div>
              </div>
              <div className="flex gap-0 shrink-0 [&>button]:p-1 xl:[&>button]:p-2">
                <button
                  onClick={() => setSearchMessagesOpen(true)}
                  className="p-2 rounded-xl hover:bg-white/50 dark:hover:bg-white/20 transition-colors"
                  title={t("messages.searchMessages")}
                >
                  <Search
                    size={20}
                    className="text-zinc-700 dark:text-zinc-300"
                  />
                </button>
                {!activeConv?.isGroup && otherUser && (
                  <button
                    onClick={() =>
                      setNicknameModal({ show: true, targetUser: otherUser })
                    }
                    className="p-2 rounded-xl hover:bg-white/50 dark:hover:bg-white/20 transition-colors"
                    title={t("messages.setNickname")}
                  >
                    <Tag
                      size={20}
                      className="text-zinc-700 dark:text-zinc-300"
                    />
                  </button>
                )}
                <button
                  onClick={() => setCallHistoryOpen(true)}
                  className="p-2 rounded-xl hover:bg-white/50 dark:hover:bg-white/20 transition-colors"
                  title={t("messages.callHistory")}
                >
                  <History
                    size={20}
                    className="text-zinc-700 dark:text-zinc-300"
                  />
                </button>
                <button
                  onClick={() => handleInitiateCall("VOICE")}
                  disabled={isChatBlocked}
                  className="p-2 rounded-xl hover:bg-white/50 dark:hover:bg-white/20 disabled:opacity-40 transition-colors"
                  title={t("messages.voiceCall")}
                >
                  <Phone
                    size={20}
                    className="text-zinc-700 dark:text-zinc-300"
                  />
                </button>
                <button
                  onClick={() => handleInitiateCall("VIDEO")}
                  disabled={isChatBlocked}
                  className="p-2 rounded-xl hover:bg-white/50 dark:hover:bg-white/20 disabled:opacity-40 transition-colors"
                  title={t("messages.videoCall")}
                >
                  <Video
                    size={20}
                    className="text-zinc-700 dark:text-zinc-300"
                  />
                </button>
                {activeConv?.isGroup && (
                  <button
                    onClick={() => setGroupManageModal(true)}
                    className="p-2 rounded-xl hover:bg-white/50 dark:hover:bg-white/20 transition-colors"
                    title={t("common.settings")}
                  >
                    <Users
                      size={20}
                      className="text-zinc-700 dark:text-zinc-300"
                    />
                  </button>
                )}
              </div>
            </div>

            {/* Reply preview */}
            {replyingTo && (
              <div className="bg-white/50 dark:bg-white/10 px-4 lg:px-8 py-2 border-l-2 border-emerald-400 flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {t("messages.replyingTo")}:{" "}
                    {replyingTo.senderName || "User"}
                  </p>
                  <p className="text-sm text-zinc-700 dark:text-zinc-300 italic truncate">
                    {replyingTo.content}
                  </p>
                </div>
                <button
                  onClick={() => setReplyingTo(null)}
                  className="ml-2 p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded transition-colors shrink-0"
                >
                  <X size={16} className="text-red-600" />
                </button>
              </div>
            )}

            {/* Messages scroll area */}
            <div
              ref={messageListRef}
              className="flex-1 overflow-y-auto px-4 lg:px-8 py-4 space-y-1 min-h-0"
              onScroll={(e) => {
                const el = e.target;
                positionMessageActions(el);
                isUserAtBottom.current =
                  !pendingJump.current && el.scrollHeight - el.scrollTop - el.clientHeight < 120;
              }}
            >
              {loadingMsgs && (
                <div className="flex justify-center py-8">
                  <Loader2 size={32} className="animate-spin text-emerald-600" />
                </div>
              )}
              {!loadingMsgs && messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full py-16">
                  <Heart
                    size={48}
                    className="text-zinc-300 dark:text-zinc-600 mb-3"
                  />
                  <p className="text-zinc-500 dark:text-zinc-400">
                    {t("messages.startConversation")}
                  </p>
                </div>
              )}

              {history.first > 0 && <button disabled={paging} className="block mx-auto py-2 text-xs text-emerald-700 dark:text-emerald-400"
                onClick={() => loadMainPage(history.first - 1)}>{t("threads.olderMain")}</button>}
              {messages.map((msg, idx) => {
                const isMe = msg.senderId === currentUser.id;
                const prevMsg = messages[idx - 1];
                const showAvatar =
                  !isMe &&
                  (!prevMsg ||
                    prevMsg.senderId !== msg.senderId ||
                    new Date(msg.createdAt) - new Date(prevMsg.createdAt) >
                      60000);
                const isDeleted = msg.isDeletedForEveryone;
                const isLastOwn = isMe && lastMyMsg?.id === msg.id;
                const senderInfo = activeConv?.participants?.find(
                  (p) => p.userId === msg.senderId,
                );

                return (
                  <div
                    key={msg.id}
                    id={`msg-${msg.id}`}
                    className={
                      "flex gap-2 " +
                      (isMe ? "flex-row-reverse" : "flex-row") +
                      " items-end"
                    }
                  >
                    <div className="flex-shrink-0 w-8">
                      {!isMe &&
                        (showAvatar ? (
                          <Avatar
                            src={senderInfo?.avatarUrl || otherUser?.avatarUrl}
                            name={
                              senderInfo?.displayName || otherUser?.displayName
                            }
                            size="sm"
                          />
                        ) : (
                          <div className="w-8" />
                        ))}
                    </div>

                    <div
                      className={
                        "flex flex-col " +
                        (isMe ? "items-end" : "items-start") +
                        " max-w-[70%]"
                      }
                    >
                      {!isMe && activeConv?.isGroup && showAvatar && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-0.5 ml-1">
                          {senderInfo?.displayName || "User"}
                        </p>
                      )}

                      {editingMessageId === msg.id ? (
                        <div className="flex gap-2 items-center">
                          <input
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            className="px-3 py-2 rounded-xl border border-emerald-400 text-sm outline-none dark:bg-zinc-800 dark:text-white min-w-[200px]"
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveEdit();
                              if (e.key === "Escape") setEditingMessageId(null);
                            }}
                            autoFocus
                          />
                          <button
                            onClick={handleSaveEdit}
                            disabled={editLoading}
                            className="text-emerald-600 text-sm font-medium hover:text-emerald-700"
                          >
                            {t("common.save")}
                          </button>
                          <button
                            onClick={() => setEditingMessageId(null)}
                            className="text-zinc-500 text-sm hover:text-zinc-700"
                          >
                            {t("common.cancel")}
                          </button>
                        </div>
                      ) : (
                        <div
                          data-own={isMe || undefined}
                          onClick={event => {
                            if (window.matchMedia("(hover: none)").matches && !event.target.closest("a, button, video"))
                              setTouchActions(touchActions === msg.id ? null : msg.id);
                          }}
                          onMouseEnter={() =>
                            positionMessageActions(messageListRef.current)
                          }
                          className={
                            "message-bubble group max-w-full [overflow-wrap:anywhere] relative px-3.5 py-2.5 rounded-2xl " +
                            (isMe
                              ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white"
                              : "bg-white/80 dark:bg-white/10 text-zinc-900 dark:text-white") +
                            (isDeleted ? " opacity-60" : "")
                          }
                        >
                          <MessageBody msg={msg} isMe={isMe} />

                          {/* Reactions display */}
                          {msg.reactions &&
                            Object.keys(msg.reactions).length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {Object.entries(
                                  Object.values(msg.reactions).reduce(
                                    (acc, e) => {
                                      acc[e] = (acc[e] || 0) + 1;
                                      return acc;
                                    },
                                    {},
                                  ),
                                ).map(([emoji, count]) => (
                                  <button
                                    key={emoji}
                                    onClick={() => {
                                      const myR =
                                        msg.reactions?.[currentUser.id];
                                      if (myR === emoji)
                                        handleRemoveReaction(msg.id);
                                      else
                                        setReactionsModal({
                                          show: true,
                                          messageId: msg.id,
                                        });
                                    }}
                                    className={
                                      "text-xs px-1.5 py-0.5 rounded-full border transition-colors " +
                                      (msg.reactions?.[currentUser.id] === emoji
                                        ? "bg-emerald-100 dark:bg-emerald-900/40 border-emerald-400 text-emerald-700 dark:text-emerald-300 font-medium"
                                        : "bg-white/50 dark:bg-white/20 border-white/30 dark:border-white/10")
                                    }
                                  >
                                    {emoji}
                                    {count > 1 ? " " + count : ""}
                                  </button>
                                ))}
                              </div>
                            )}

                          {/* Hover actions */}
                          {!isDeleted && (
                            <div
                              data-open={
                                touchActions === msg.id ||
                                reactionsModal.messageId === msg.id ||
                                forwardModal.messageId === msg.id ||
                                undefined
                              }
                              className="message-actions absolute hidden group-hover:flex gap-0.5 items-center bg-white/80 dark:bg-zinc-800/80 backdrop-blur-md px-1.5 py-1 rounded-xl border border-white/30 dark:border-white/10 shadow-lg shadow-black/10"
                            >
                              <button
                                onClick={() =>
                                  setReactionsModal({
                                    show: true,
                                    messageId: msg.id,
                                  })
                                }
                                className="p-1 rounded hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
                                title={t("messages.addReaction")}
                              >
                                <Smile size={18} />
                              </button>
                              {!isChatBlocked && <button
                                onClick={() => openThread(msg)}
                                title={t("threads.replyInThread")} aria-label={t("threads.replyInThread")}
                                className="p-1 rounded text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15">
                                <MessagesSquare size={16} strokeWidth={1.75} />
                              </button>}
                              <button
                                onClick={() =>
                                  setReplyingTo({
                                    id: msg.id,
                                    senderName:
                                      senderInfo?.displayName ||
                                      otherUser?.displayName,
                                    content: msg.content,
                                  })
                                }
                                className="p-1 rounded hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
                                title={t("messages.reply")}
                              >
                                <Reply
                                  size={14}
                                  className="text-zinc-600 dark:text-zinc-300"
                                />
                              </button>
                              {!activeConv?.isGroup && (
                                <button
                                  onClick={() =>
                                    setForwardModal({
                                      show: true,
                                      messageId: msg.id,
                                    })
                                  }
                                  className="p-1 rounded hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
                                  title={t("messages.forward")}
                                >
                                  <Share2
                                    size={14}
                                    className="text-zinc-600 dark:text-zinc-300"
                                  />
                                </button>
                              )}
                              {isMe && (
                                <button
                                  onClick={() => handlePinMessage(msg.id)}
                                  className="p-1 rounded hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
                                  title={t("messages.pin")}
                                >
                                  <Pin
                                    size={14}
                                    className="text-zinc-600 dark:text-zinc-300"
                                  />
                                </button>
                              )}
                              {isMe && (
                                <button
                                  onClick={() => handleEditMessage(msg)}
                                  className="p-1 rounded hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
                                  title={t("common.edit")}
                                >
                                  <Edit
                                    size={14}
                                    className="text-zinc-600 dark:text-zinc-300"
                                  />
                                </button>
                              )}
                              {isMe && (
                                <button
                                  onClick={() => handleUnsendMessage(msg.id)}
                                  className="p-1 rounded hover:bg-teal-100 dark:hover:bg-teal-900/20 transition-colors"
                                  title={t("messages.unsend")}
                                >
                                  <Undo2 size={14} className="text-teal-600" />
                                </button>
                              )}
                              {isMe && (
                                <button
                                  onClick={() => handleDeleteMessage(msg.id)}
                                  className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/20 transition-colors"
                                  title={t("messages.delete")}
                                >
                                  <Trash2 size={14} className="text-red-600" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {!isChatBlocked && <ThreadSummary msg={msg} conversation={activeConv} onOpen={() => openThread(msg)} />}
                      {/* Timestamp + read receipt */}
                      <div
                        className={
                          "flex items-center gap-1 mt-0.5 " +
                          (isMe ? "flex-row-reverse" : "flex-row")
                        }
                      >
                        <span className="text-[11px] text-zinc-400 dark:text-zinc-500 px-1">
                          {new Date(msg.createdAt).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {isLastOwn && isLastMsgRead && (
                          <span className="text-[11px] text-emerald-500 dark:text-emerald-400 font-medium">
                            {t("messages.seen")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {history.last + 1 < history.total && <button disabled={paging} className="block mx-auto py-2 text-xs text-emerald-700 dark:text-emerald-400"
                onClick={() => loadMainPage(history.last + 1)}>{t("threads.newerMain")}</button>}
              <div ref={messagesEndRef} />
            </div>

            {/* Typing indicator */}
            {typingUsers.length > 0 && (
              <div className="px-4 lg:px-8 pb-1 shrink-0">
                <div className="flex items-center gap-2">
                  <Avatar
                    src={
                      activeConv?.participants?.find(
                        (p) => p.userId === typingUsers[0],
                      )?.avatarUrl
                    }
                    name={
                      activeConv?.participants?.find(
                        (p) => p.userId === typingUsers[0],
                      )?.displayName
                    }
                    size="xs"
                  />
                  <div className="flex items-center gap-1 bg-white/60 dark:bg-white/10 backdrop-blur-md rounded-full px-3 py-2 shadow-sm border border-white/20 dark:border-white/10">
                    <span
                      className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce"
                      style={{ animationDelay: "0ms" }}
                    />
                    <span
                      className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce"
                      style={{ animationDelay: "150ms" }}
                    />
                    <span
                      className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce"
                      style={{ animationDelay: "300ms" }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Attachment previews */}
            {attachmentUploadError && (
              <p className="px-4 lg:px-8 py-2 text-sm text-red-600 dark:text-red-400" role="alert">
                {attachmentUploadError}
              </p>
            )}
            {attachments.length > 0 && (
              <div className="px-4 lg:px-8 py-2 border-t border-white/20 dark:border-white/10 bg-white/40 dark:bg-white/5 backdrop-blur-md shrink-0">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-xs text-zinc-500">
                    {attachments.filter((a) => !a.uploading).length}/10{" "}
                    {t("messages.files")}
                  </span>
                  {attachments.map((att, i) => (
                    <div key={att._tempId || i} className="relative">
                      {att.uploading ? (
                        <div className="w-16 h-16 bg-white/50 dark:bg-white/10 rounded-lg flex items-center justify-center">
                          <Loader2
                            size={20}
                            className="animate-spin text-emerald-500"
                          />
                        </div>
                      ) : (
                        renderAttachmentPreview(att)
                      )}
                      {!att.uploading && (
                        <button
                          onClick={() => removeAttachment(i)}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center hover:bg-red-600 shadow"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Block status banner */}
            {isChatBlocked && (
              <div
                className={`px-4 lg:px-8 py-3 border-t border-white/20 dark:border-white/10 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 ${
                  blockStatus.isBlocked
                    ? "bg-amber-50/80 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200"
                    : "bg-rose-50/80 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {blockStatus.isBlocked ? (
                    <Ban
                      size={18}
                      className="shrink-0 text-amber-600 dark:text-amber-400"
                    />
                  ) : (
                    <AlertTriangle
                      size={18}
                      className="shrink-0 text-rose-600 dark:text-rose-400"
                    />
                  )}
                  <p className="text-sm font-medium">
                    {blockStatus.isBlocked
                      ? t("messages.youBlockedBanner")
                      : t("messages.blockedByBanner")}
                  </p>
                </div>
                {blockStatus.isBlocked && (
                  <button
                    onClick={handleUnblockActiveUser}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-semibold hover:scale-[1.02] transition-transform shrink-0"
                  >
                    {t("messages.unblock")}
                  </button>
                )}
              </div>
            )}

            {/* Input bar */}
            <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-t border-white/20 dark:border-white/10 px-4 lg:px-8 py-3 shrink-0">
              <form onSubmit={handleSend} className="flex gap-2 items-center">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={
                    isChatBlocked || uploadingFile || attachments.length >= 10
                  }
                  className="p-2.5 rounded-full hover:bg-white/50 dark:hover:bg-white/20 text-zinc-600 dark:text-zinc-400 disabled:opacity-40 shrink-0 transition-colors"
                  title={t("messages.attach")}
                >
                  <Plus size={20} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/gif,video/*,.pdf,.docx,.doc,.zip,.rar"
                  className="hidden"
                  onChange={handleFileSelect}
                />

                <input
                  value={input}
                  onChange={handleInputChange}
                  placeholder={
                    isChatBlocked
                      ? blockStatus.isBlocked
                        ? t("messages.youBlockedBanner")
                        : t("messages.blockedByBanner")
                      : "Aa"
                  }
                  disabled={isChatBlocked || sending}
                  className="min-w-0 flex-1 px-4 py-2.5 bg-white/50 dark:bg-white/5 rounded-full text-sm outline-none focus:ring-2 focus:ring-emerald-400/60 text-zinc-900 dark:text-zinc-100 border border-white/20 dark:border-white/10 transition-all disabled:opacity-50"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e);
                    }
                  }}
                />

                <button
                  type="submit"
                  disabled={
                    isChatBlocked ||
                    (!input.trim() &&
                      attachments.filter((a) => !a.uploading).length === 0) ||
                    sending ||
                    uploadingFile
                  }
                  className="p-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:shadow-lg hover:shadow-emerald-400/30 disabled:opacity-40 shrink-0 transition-all"
                >
                  {sending ? (
                    <Loader2 size={20} className="animate-spin" />
                  ) : (
                    <Send size={20} />
                  )}
                </button>
              </form>
            </div>
          </>
        )}
      </div>

      <AnimatePresence mode="wait">
        {threads.selected && !isChatBlocked && (
          <ThreadPanel key={threads.selected.id} selected={threads.selected} uid={currentUser.id}
            title={activeConv?.groupName || otherNickname || otherUser?.displayName}
            modalOpen={groupManageModal || createGroupModal || reactionsModal.show || nicknameModal.show ||
              searchMessagesOpen || callHistoryOpen || forwardModal.show || callState.active || !!editingMessageId}
            close={() => threads.select(null)}
            jump={() => {
              const target = threads.selected;
              threads.select(null);
              setTimeout(() => {
                if (activeConvIdRef.current === target.conversationId) handleSelectSearchResult(target);
              }, 200);
            }}
            reload={threads.reload}
            syncRoot={root => {
              threads.select(prev => prev?.id === root.id ? root : prev);
              setMessages(prev => prev.map(msg => msg.id === root.id ? root : msg));
            }} />
        )}
      </AnimatePresence>
      {threads.notice && <div role="status" className="absolute z-40 top-3 right-3 max-w-[90%] rounded-2xl border border-emerald-500/20 bg-white/95 dark:bg-zinc-900/95 shadow-lg px-4 py-3 text-sm text-zinc-900 dark:text-zinc-100">
        {t("threads.notification", { name: threads.notice.sender })}
      </div>}

      {/* Reaction picker modal */}
      {reactionsModal.show && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center pb-28"
          onClick={() => setReactionsModal({ show: false, messageId: null })}
        >
          <div
            className="bg-white/80 dark:bg-zinc-800/80 backdrop-blur-md rounded-2xl shadow-2xl shadow-black/20 p-3 flex gap-2 border border-white/30 dark:border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            {EMOJI_LIST.map((emoji) => (
              <button
                key={emoji}
                onClick={() => handleAddReaction(emoji)}
                className="text-2xl hover:scale-125 transition-transform p-1 hover:bg-white/50 dark:hover:bg-white/10 rounded-lg"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Group Management Modal */}
      {groupManageModal && activeConv?.isGroup && (
        <GroupManagementModal
          conversation={activeConv}
          currentUserId={currentUser.id}
          nicknames={nicknames}
          onOpenNickname={(member) =>
            setNicknameModal({ show: true, targetUser: member })
          }
          onClose={() => setGroupManageModal(false)}
          onUpdate={(updatedConv) => {
            setConversations((prev) =>
              prev.map((c) => (c.id === updatedConv.id ? updatedConv : c)),
            );
            setArchivedConversations((prev) =>
              prev.map((c) => (c.id === updatedConv.id ? updatedConv : c)),
            );
          }}
          onDelete={() => {
            setActiveConvId(null);
            loadConversations();
          }}
          onLeave={() => {
            setActiveConvId(null);
            loadConversations();
          }}
        />
      )}

      {/* Nickname Modal */}
      <NicknameModal
        show={nicknameModal.show}
        targetUser={nicknameModal.targetUser}
        currentNickname={
          nicknameModal.targetUser
            ? nicknames[nicknameModal.targetUser.userId]
            : ""
        }
        onClose={() => setNicknameModal({ show: false, targetUser: null })}
        onSaved={(uid, nick) => {
          setNicknames((prev) => {
            const next = { ...prev };
            if (nick) next[uid] = nick;
            else delete next[uid];
            return next;
          });
        }}
      />

      {/* Call History Modal */}
      <CallHistoryModal
        show={callHistoryOpen}
        conversationId={activeConvId}
        currentUserId={currentUser.id}
        onClose={() => setCallHistoryOpen(false)}
        onCallBack={
          !activeConv?.isGroup && !isChatBlocked ? handleInitiateCall : null
        }
      />

      {/* Create Group Modal */}
      {createGroupModal && (
        <CreateGroupModal
          onClose={() => setCreateGroupModal(false)}
          onCreated={(newConv) => {
            setConversations((prev) => [newConv, ...prev]);
            openConversation(newConv.id);
          }}
          allUsers={allUsers.filter((u) => u.id !== currentUser.id)}
          currentUserId={currentUser.id}
          conversations={conversations}
        />
      )}

      {/* Forward Modal */}
      <ForwardModal
        show={forwardModal.show}
        onClose={() => setForwardModal({ show: false, messageId: null })}
        conversations={conversations}
        currentUserId={currentUser.id}
        activeConvId={activeConvId}
        onForward={handleForwardMessage}
      />

      {/* Search Messages Modal */}
      <SearchMessagesModal
        show={searchMessagesOpen}
        onClose={() => setSearchMessagesOpen(false)}
        conversationId={activeConvId}
        activeConv={activeConv}
        currentUser={currentUser}
        onSelectMessage={handleSelectSearchResult}
      />

      {/* Call Modal */}
      {callState.active && (
        <AdvancedCallModal
          callState={callState}
          stateManager={callManagerRef.current}
          controls={callControlsRef.current}
          onDecline={handleDeclineCall}
          onAccept={handleAcceptCall}
          onEnd={handleEndCall}
          onMuteToggle={handleMuteToggle}
          onVideoToggle={handleVideoToggle}
          onSwitchCamera={handleSwitchCamera}
          onSpeakerToggle={handleSpeakerToggle}
          onPiPToggle={handlePiPToggle}
          otherUser={callState.otherUser}
          localStream={localStream}
          remoteStream={remoteStream}
        />
      )}
    </div>
  );
}
