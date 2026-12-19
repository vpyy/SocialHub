import { useState } from "react";
import { createPortal } from "react-dom";
import { Share2, X } from "lucide-react";
import chatService from "../services/chatService";
import postService from "../services/postService";
import Avatar from "./ui/Avatar";
import GroupAvatar from "./GroupAvatar";

export default function ShareButton({
  postId,
  post,
  shareCount = 0,
  onShareCountChange,
}) {
  const [showModal, setShowModal] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [conversations, setConversations] = useState([]);
  const [selectedConvs, setSelectedConvs] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [sending, setSending] = useState(false);
  const [localShareCount, setLocalShareCount] = useState(shareCount);

  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");

  const handleOpenModal = async () => {
    if (!showModal) {
      // Load conversations
      setLoadingConvs(true);
      try {
        const res = await chatService.getConversations(0, 100);
        const data = res?.data ?? res;
        setConversations(data?.content ?? []);
      } catch (e) {
        console.error("Error loading conversations:", e);
        alert("Không thể tải danh sách bạn bè");
      } finally {
        setLoadingConvs(false);
      }
    }
    setShowModal(!showModal);
  };

  // Filter conversations by search
  const filteredConversations = searchQ.trim()
    ? conversations.filter((c) => {
        const other = c.participants?.find((p) => p.userId !== currentUser.id);
        const displayName = c.isGroup
          ? c.groupName
          : other?.displayName || other?.username || "";
        const username = other?.username || "";
        const q = searchQ.toLowerCase();
        return (
          displayName.toLowerCase().includes(q) ||
          username.toLowerCase().includes(q)
        );
      })
    : conversations;

  // Toggle select conversation
  const handleToggleConv = (convId) => {
    setSelectedConvs((prev) =>
      prev.includes(convId)
        ? prev.filter((id) => id !== convId)
        : [...prev, convId],
    );
  };

  // Send to all selected conversations
  const handleSendAll = async () => {
    if (selectedConvs.length === 0) {
      alert("Chọn ít nhất 1 người để chia sẻ");
      return;
    }

    setSending(true);
    let successCount = 0;
    let failCount = 0;

    try {
      for (const convId of selectedConvs) {
        try {
          await chatService.sendMessage(convId, {
            messageType: "POST",
            sharedPostId: postId,
          });
          successCount++;
        } catch (e) {
          console.error("Error sending to conversation:", convId, e);
          failCount++;
        }
      }

      if (successCount > 0) {
        // Increment share count on backend (only once per share action, not per recipient)
        try {
          await postService.incrementShareCount(postId);
          const newShareCount = localShareCount + 1; // Increment by 1, not by successCount
          setLocalShareCount(newShareCount);
          if (onShareCountChange) {
            onShareCountChange(newShareCount);
          }
        } catch (e) {
          console.error("Error incrementing share count:", e);
        }

        alert(
          `Đã chia sẻ tới ${successCount} người${failCount > 0 ? `, ${failCount} người thất bại` : ""}`,
        );
      } else {
        alert("Không thể chia sẻ bài viết");
      }
      setShowModal(false);
      setSelectedConvs([]);
      setSearchQ("");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Share Button */}
      <button
        onClick={handleOpenModal}
        className="flex items-center justify-center gap-1.5 px-1 py-1.5 rounded-xl hover:bg-teal-500/10 transition-colors group text-zinc-600 dark:text-zinc-400 hover:text-teal-500"
        title="Chia sẻ bài viết"
      >
        <Share2 size={20} strokeWidth={1.75} />
        {localShareCount > 0 && (
          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
            {localShareCount}
          </span>
        )}
      </button>

      {/* Share Modal - rendered via portal so it's never clipped by parent */}
      {showModal && createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
          <div className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/40 dark:border-white/10 max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden">

            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-white/30 dark:border-white/10 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Chia sẻ bài viết
              </h2>
              <button
                onClick={() => { setShowModal(false); setSearchQ(""); setSelectedConvs([]); }}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Search Bar */}
            <div className="px-6 py-3 border-b border-white/30 dark:border-white/10 shrink-0">
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Tìm bạn bè hoặc nhóm..."
                className="w-full px-4 py-2.5 bg-white/50 dark:bg-white/5 rounded-xl text-sm border border-white/40 dark:border-white/10 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition-colors"
              />
            </div>

            {/* Main Content — 2 columns */}
            <div className="flex-1 overflow-hidden flex gap-4 p-5 min-h-0">

              {/* Left: Conversations List */}
              <div className="flex-1 flex flex-col min-w-0">
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">
                  Danh sách ({filteredConversations.length})
                </p>
                <div className="flex-1 overflow-y-auto space-y-1 bg-white/40 dark:bg-white/5 rounded-2xl border border-white/40 dark:border-white/10 p-2">
                  {loadingConvs ? (
                    <div className="flex justify-center py-8">
                      <div className="animate-spin rounded-full h-6 w-6 border-2 border-zinc-300 border-t-emerald-500" />
                    </div>
                  ) : filteredConversations.length === 0 ? (
                    <div className="flex justify-center py-8">
                      <p className="text-sm text-zinc-400 dark:text-zinc-500">
                        {conversations.length === 0 ? "Chưa có cuộc trò chuyện" : "Không tìm thấy"}
                      </p>
                    </div>
                  ) : (
                    filteredConversations.map((conv) => {
                      const other = conv.participants?.find((p) => p.userId !== currentUser.id);
                      if (!other && !conv.isGroup) return null;
                      const displayName = conv.isGroup ? conv.groupName : other?.displayName || other?.username;
                      const isSelected = selectedConvs.includes(conv.id);

                      return (
                        <label
                          key={conv.id}
                          className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-emerald-500/10 dark:bg-emerald-400/10 border border-emerald-400/30 dark:border-emerald-400/20"
                              : "hover:bg-white/60 dark:hover:bg-white/10 border border-transparent"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleConv(conv.id)}
                            className="w-4 h-4 rounded accent-emerald-600 shrink-0"
                          />
                          {conv.isGroup ? (
                            <GroupAvatar conversation={conv} size="sm" />
                          ) : (
                            <Avatar src={other?.avatarUrl || ""} name={displayName} size="sm" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {displayName}
                            </p>
                            {!conv.isGroup && (
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                @{other?.username}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right: Selected Recipients */}
              <div className="w-56 flex flex-col border-l border-white/30 dark:border-white/10 pl-4">
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">
                  Đã chọn ({selectedConvs.length})
                </p>
                <div className="flex-1 overflow-y-auto space-y-1.5">
                  {selectedConvs.length === 0 ? (
                    <div className="flex items-center justify-center h-24">
                      <p className="text-xs text-zinc-400 dark:text-zinc-500 text-center">
                        Chọn người để chia sẻ
                      </p>
                    </div>
                  ) : (
                    conversations
                      .filter((c) => selectedConvs.includes(c.id))
                      .map((conv) => {
                        const other = conv.participants?.find((p) => p.userId !== currentUser.id);
                        const displayName = conv.isGroup ? conv.groupName : other?.displayName || other?.username;
                        return (
                          <div
                            key={conv.id}
                            className="flex items-center gap-2 p-2 bg-emerald-500/10 dark:bg-emerald-400/10 rounded-xl border border-emerald-400/20 dark:border-emerald-400/10"
                          >
                            {conv.isGroup ? (
                              <GroupAvatar conversation={conv} size="xs" />
                            ) : (
                              <Avatar src={other?.avatarUrl || ""} name={displayName} size="xs" />
                            )}
                            <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate flex-1">
                              {displayName}
                            </p>
                            <button
                              onClick={() => handleToggleConv(conv.id)}
                              className="text-zinc-400 hover:text-rose-500 dark:hover:text-rose-400 shrink-0 transition-colors"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-white/30 dark:border-white/10 flex gap-3 justify-end shrink-0">
              <button
                onClick={() => { setShowModal(false); setSearchQ(""); setSelectedConvs([]); }}
                disabled={sending}
                className="px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-white/50 dark:hover:bg-white/10 rounded-xl transition-colors disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                onClick={handleSendAll}
                disabled={sending || selectedConvs.length === 0}
                className="px-5 py-2 text-sm font-semibold bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-sm shadow-emerald-500/30"
              >
                {sending ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/40 border-t-white" />
                    Đang gửi...
                  </>
                ) : (
                  <>
                    <Share2 size={16} />
                    Gửi{selectedConvs.length > 1 ? ` (${selectedConvs.length})` : ""}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      , document.body)}
    </>
  );
}
