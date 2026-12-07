import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import postService from "../services/postService";
import { X } from "lucide-react";

export default function CreatePostBar({ onPostCreated }) {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [content, setContent] = useState("");
  const [mediaUrls, setMediaUrls] = useState([]); // Array of {type, url}
  const [videoUrl, setVideoUrl] = useState("");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  // ── Hashtag state ──
  const [hashtagInput, setHashtagInput] = useState("");
  const [hashtags, setHashtags] = useState([]);
  const fileInputRef = useRef(null);

  // ─── read user from localStorage for display ──────────────
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  // ─── submit ────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!content.trim() && mediaUrls.length === 0 && !videoUrl) {
      alert(t("post.writeComment"));
      return;
    }

    setIsSubmitting(true);
    try {
      const media = [
        ...mediaUrls, // Already {type, url} format
        ...(videoUrl ? [{ type: "VIDEO", url: videoUrl }] : []),
      ];

      await postService.createPost({
        content: content.trim(),
        visibility,
        media,
        hashtags,
      });

      setContent("");
      setMediaUrls([]);
      setVideoUrl("");
      setHashtags([]);
      setHashtagInput("");
      setVisibility("PUBLIC");
      setShowModal(false);
      setUploadProgress(0);
      if (onPostCreated) onPostCreated();
    } catch (error) {
      console.error("Error creating post:", error);
      alert(t("post.deleteConfirm")); // Reuse as generic error
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveMedia = (index) => {
    setMediaUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFileUpload = async (event) => {
    const files = Array.from(event.target.files);
    if (!files.length) return;

    setUploading(true);
    setUploadProgress(0);

    try {
      // Filter for image files only
      const imageFiles = files.filter((f) => f.type.startsWith("image/"));

      if (imageFiles.length === 0) {
        alert("Vui lòng chọn file hình ảnh");
        setUploading(false);
        return;
      }

      // Validate file size (max 10MB per file)
      for (const file of imageFiles) {
        if (file.size > 10 * 1024 * 1024) {
          alert(`"${file.name}" quá lớn (tối đa 10 MB)`);
          return;
        }
      }

      // Upload multiple files
      const uploadedMediaList = [];
      for (let i = 0; i < imageFiles.length; i++) {
        try {
          const response = await postService.uploadMedia(imageFiles[i]);
          const uploadedData = response?.data || response;
          if (uploadedData.url) {
            uploadedMediaList.push({ type: "IMAGE", url: uploadedData.url });
          }
          setUploadProgress(Math.round(((i + 1) / imageFiles.length) * 100));
        } catch (err) {
          console.error(`Failed to upload ${imageFiles[i].name}:`, err);
          alert(`Không thể tải lên "${imageFiles[i].name}"`);
        }
      }

      setMediaUrls((prev) => [...prev, ...uploadedMediaList]);
    } catch (error) {
      console.error("Upload error:", error);
      alert("Lỗi tải lên. Vui lòng thử lại.");
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // ─── reset & close ─────────────────────────────────────────
  const handleClose = () => {
    if (isSubmitting || uploading) return;
    setContent("");
    setMediaUrls([]);
    setVideoUrl("");
    setHashtags([]);
    setHashtagInput("");
    setVisibility("PUBLIC");
    setShowModal(false);
    setUploadProgress(0);
  };

  // ─── hashtag helpers ───────────────────────────────────────
  const addHashtag = (raw) => {
    const tag = raw
      .replace(/^#+/, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_");
    if (tag && !hashtags.includes(tag)) {
      setHashtags((prev) => [...prev, tag]);
    }
    setHashtagInput("");
  };

  const handleHashtagKeyDown = (e) => {
    if (["Enter", " ", ","].includes(e.key)) {
      e.preventDefault();
      addHashtag(hashtagInput);
    }
    if (e.key === "Backspace" && !hashtagInput && hashtags.length) {
      setHashtags((prev) => prev.slice(0, -1));
    }
  };

  const removeHashtag = (tag) =>
    setHashtags((prev) => prev.filter((t) => t !== tag));

  // ─── render ────────────────────────────────────────────────
  return (
    <>
      {/* Trigger bar — glass */}
      <div className="card-glass p-4 mb-4">
        <div className="flex items-center gap-3">
          <img
            src={
              currentUser.avatarUrl ||
              "https://ui-avatars.com/api/?name=U&background=4648d4&color=fff"
            }
            alt="avatar"
            className="w-10 h-10 rounded-full object-cover border-2 border-white/70 dark:border-white/20 shadow-sm"
          />
          <button
            onClick={() => setShowModal(true)}
            className="flex-1 py-2.5 px-4 bg-white/50 dark:bg-white/5 hover:bg-white/70 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 text-left rounded-full transition-colors text-sm"
          >
            {t("post.whatsOnMind")}
          </button>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/30 dark:bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card-glass max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-white/30 dark:border-white/10">
            {/* Header */}
            <div className="p-4 border-b border-white/20 dark:border-white/5 flex items-center justify-between shrink-0">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {t("feed.createPost")}
              </h2>
              <button
                onClick={handleClose}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 p-1 hover:bg-slate-100/50 dark:hover:bg-white/10 rounded-full transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 overflow-y-auto flex-1">
              {/* User info row */}
              <div className="flex items-center gap-3 mb-4">
                <img
                  src={
                    currentUser.avatarUrl ||
                    "https://ui-avatars.com/api/?name=U&background=4648d4&color=fff"
                  }
                  alt="avatar"
                  className="w-10 h-10 rounded-full object-cover border-2 border-white dark:border-slate-700 shadow-sm"
                />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white text-sm">
                    {currentUser.displayName || currentUser.username || "User"}
                  </p>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value)}
                    disabled={isSubmitting}
                    className="text-xs text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded px-2 py-0.5 mt-0.5 border-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors dark:text-slate-200"
                  >
                    <option value="PUBLIC">🌍 {t("post.public")}</option>
                    <option value="FOLLOWERS">👥 {t("post.followers")}</option>
                    <option value="PRIVATE">🔒 {t("post.onlyMe")}</option>
                  </select>
                </div>
              </div>

              {/* Content */}
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={t("post.whatsOnMind")}
                disabled={isSubmitting}
                className="w-full min-h-[120px] p-2 bg-transparent text-slate-800 dark:text-white text-base resize-none focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />

              {/* Media previews */}
              {mediaUrls.length > 0 && (
                <div className="mb-3 grid gap-2 grid-cols-2">
                  {mediaUrls.map((media, i) => (
                    <div
                      key={i}
                      className="relative group rounded-lg overflow-hidden border border-white/20 dark:border-white/10"
                    >
                      <img
                        src={media.url}
                        alt={`Preview ${i + 1}`}
                        className="w-full h-32 object-cover"
                      />
                      <button
                        onClick={() => handleRemoveMedia(i)}
                        disabled={isSubmitting}
                        className="absolute top-1.5 right-1.5 bg-red-600 text-white p-1.5 rounded-full hover:bg-red-700 disabled:opacity-50 shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Xóa ảnh"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Media section */}
              <div className="p-3 bg-white/50 dark:bg-white/5 rounded-lg border border-white/20 dark:border-white/10 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {t("post.addPhoto")}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  {/* File picker */}
                  <label className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600 rounded-lg cursor-pointer transition-colors text-sm font-medium text-slate-700 dark:text-slate-300">
                    <svg
                      className="w-5 h-5 text-green-600"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
                    </svg>
                    {uploading ? `${uploadProgress}%` : t("post.addPhoto")}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      disabled={isSubmitting || uploading}
                      className="hidden"
                    />
                  </label>

                  {uploading && (
                    <div className="flex items-center gap-1.5 text-sm text-indigo-600 dark:text-indigo-400">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current" />
                      {t("post.uploading")}
                    </div>
                  )}
                </div>
              </div>

              {/* Video URL */}
              <input
                type="text"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="YouTube/Vimeo URL…"
                disabled={isSubmitting}
                className="w-full py-2 px-4 bg-white/50 dark:bg-white/5 rounded-full text-sm border border-white/20 dark:border-white/10 focus:outline-none focus:border-indigo-400/60 focus:ring-1 focus:ring-indigo-400/60 disabled:opacity-50 dark:text-white dark:placeholder-slate-500"
              />

              {/* Hashtag input */}
              <div className="mt-3">
                <div className="flex items-center gap-1.5 flex-wrap min-h-[40px] px-3 py-2 bg-white/50 dark:bg-white/5 rounded-xl border border-white/20 dark:border-white/10 focus-within:border-indigo-400/60 dark:focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-300 dark:focus-within:ring-indigo-400 transition-all">
                  <span className="text-indigo-400 text-sm font-bold select-none">
                    #
                  </span>
                  {hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="flex items-center gap-1 px-2.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-medium"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeHashtag(tag)}
                        className="text-indigo-400 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-200 leading-none"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={hashtagInput}
                    onChange={(e) => setHashtagInput(e.target.value)}
                    onKeyDown={handleHashtagKeyDown}
                    onBlur={() =>
                      hashtagInput.trim() && addHashtag(hashtagInput)
                    }
                    placeholder={
                      hashtags.length === 0 ? "Add hashtag (Enter)" : ""
                    }
                    disabled={isSubmitting}
                    className="flex-1 min-w-[120px] bg-transparent text-sm outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 disabled:opacity-50 dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-white/20 dark:border-white/5 flex justify-end gap-2 shrink-0">
              <button
                onClick={handleClose}
                disabled={isSubmitting || uploading}
                className="px-6 py-2 text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10 rounded-full transition-colors disabled:opacity-50 font-medium"
              >
                {t("common.cancel")}
              </button>
              <button
                onClick={handleSubmit}
                disabled={
                  isSubmitting ||
                  uploading ||
                  (!content.trim() && mediaUrls.length === 0 && !videoUrl)
                }
                className="px-6 py-2 bg-indigo-600 dark:bg-indigo-600 text-white rounded-full hover:bg-indigo-700 dark:hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium"
              >
                {isSubmitting ? t("post.posting") : t("post.post")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
