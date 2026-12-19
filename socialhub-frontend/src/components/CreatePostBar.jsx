import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import postService from "../services/postService";
import Avatar from "./ui/Avatar";
import ImageWithFallback from "./ui/ImageWithFallback";
import { getImageUploadError, validateImageFile } from "../utils/imageUpload";
import {
  X,
  Image as ImageIcon,
  Video,
  Trash2,
  Play,
  Pause,
  Globe,
  Users,
  Lock,
  Hash,
  Loader2,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

export default function CreatePostBar({ onPostCreated }) {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [content, setContent] = useState("");
  const [mediaUrls, setMediaUrls] = useState([]); // Array of {type, url}
  const [visibility, setVisibility] = useState("PUBLIC");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingFile, setUploadingFile] = useState(""); // Current file being uploaded
  const [imageUploadError, setImageUploadError] = useState("");

  // Video preview state
  const [videoPreview, setVideoPreview] = useState(null); // {url, file}
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const videoPreviewRef = useRef(null);

  // Hashtag state
  const [hashtagInput, setHashtagInput] = useState("");
  const [hashtags, setHashtags] = useState([]);

  const imageFileInputRef = useRef(null);
  const videoFileInputRef = useRef(null);

  // Read user from localStorage for display
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  // Handle video preview play/pause
  const toggleVideoPreview = () => {
    if (!videoPreviewRef.current) return;

    if (isVideoPlaying) {
      videoPreviewRef.current.pause();
    } else {
      videoPreviewRef.current.play();
    }
    setIsVideoPlaying(!isVideoPlaying);
  };

  // Submit post
  const handleSubmit = async () => {
    if (!content.trim() && mediaUrls.length === 0 && !videoPreview) {
      alert(
        t("post.writeComment", {
          defaultValue: "Vui lòng nhập nội dung hoặc thêm media",
        }),
      );
      return;
    }

    // Don't allow submission while uploading
    if (uploading) {
      alert("Vui lòng đợi upload hoàn tất");
      return;
    }

    setIsSubmitting(true);
    try {
      // If video preview exists but not uploaded yet, upload it first
      let finalMedia = [...mediaUrls];

      if (videoPreview && !videoPreview.uploaded) {
        setUploading(true);
        setUploadingFile(videoPreview.file.name);
        try {
          const response = await postService.uploadMedia(videoPreview.file, "video");
          const uploadedData = response?.data || response;
          if (uploadedData.url) {
            finalMedia.push({ type: "VIDEO", url: uploadedData.url });
          }
        } catch (err) {
          console.error("Failed to upload video:", err);
          alert("Không thể tải lên video. Vui lòng thử lại.");
          setIsSubmitting(false);
          setUploading(false);
          return;
        }
        setUploading(false);
      }

      await postService.createPost({
        content: content.trim(),
        visibility,
        media: finalMedia,
        hashtags,
      });

      // Reset form
      setContent("");
      setMediaUrls([]);
      setVideoPreview(null);
      setHashtags([]);
      setHashtagInput("");
      setVisibility("PUBLIC");
      setShowModal(false);
      setUploadProgress(0);
      setUploadingFile("");

      if (onPostCreated) onPostCreated();
    } catch (error) {
      console.error("Error creating post:", error);
      alert("Không thể đăng bài. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Remove image from media array
  const handleRemoveMedia = (index) => {
    setMediaUrls((prev) => prev.filter((_, i) => i !== index));
  };

  // Handle image file upload
  const handleImageUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const validationError = files
      .map((file) => validateImageFile(file, t))
      .find(Boolean);
    if (validationError) {
      setImageUploadError(validationError);
      if (imageFileInputRef.current) imageFileInputRef.current.value = "";
      return;
    }

    setImageUploadError("");
    setUploading(true);
    setUploadProgress(0);

    try {
      const imageFiles = files;

      // Upload multiple files
      const uploadedMediaList = [];
      for (let i = 0; i < imageFiles.length; i++) {
        setUploadingFile(imageFiles[i].name);
        try {
          const response = await postService.uploadMedia(imageFiles[i]);
          const uploadedData = response?.data || response;
          if (uploadedData.url) {
            uploadedMediaList.push({ type: "IMAGE", url: uploadedData.url });
          } else {
            setImageUploadError(t("imageUpload.uploadFailed"));
          }
          setUploadProgress(Math.round(((i + 1) / imageFiles.length) * 100));
        } catch (err) {
          console.error(`Failed to upload ${imageFiles[i].name}:`, err);
          setImageUploadError(getImageUploadError(err, t));
        }
      }

      setMediaUrls((prev) => [...prev, ...uploadedMediaList]);
    } catch (error) {
      console.error("Upload error:", error);
      setImageUploadError(getImageUploadError(error, t));
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadingFile("");
      if (imageFileInputRef.current) imageFileInputRef.current.value = "";
    }
  };

  // Handle video file selection (preview only, upload on submit)
  const handleVideoSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate video file
    if (!file.type.startsWith("video/")) {
      alert("Vui lòng chọn file video");
      return;
    }

    // Validate file size (max 100MB)
    if (file.size > 100 * 1024 * 1024) {
      alert("Video quá lớn (tối đa 100 MB)");
      return;
    }

    // Create preview URL
    const previewUrl = URL.createObjectURL(file);
    setVideoPreview({ url: previewUrl, file, uploaded: false });
    setIsVideoPlaying(false);

    if (videoFileInputRef.current) videoFileInputRef.current.value = "";
  };

  // Remove video preview
  const handleRemoveVideo = () => {
    if (videoPreview?.url) {
      URL.revokeObjectURL(videoPreview.url);
    }
    setVideoPreview(null);
    setIsVideoPlaying(false);
  };

  // Reset & close modal
  const handleClose = () => {
    if (isSubmitting || uploading) return;

    // Clean up video preview URL
    if (videoPreview?.url) {
      URL.revokeObjectURL(videoPreview.url);
    }

    setContent("");
    setMediaUrls([]);
    setVideoPreview(null);
    setHashtags([]);
    setHashtagInput("");
    setVisibility("PUBLIC");
    setShowModal(false);
    setUploadProgress(0);
    setUploadingFile("");
    setIsVideoPlaying(false);
  };

  // Hashtag helpers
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

  // Render
  return (
    <>
      {/* Trigger bar - Modern glass design */}
      <div className="bg-white/80 dark:bg-zinc-800/80 backdrop-blur-xl rounded-2xl p-3.5 sm:p-5 shadow-lg border border-white/20 dark:border-zinc-700/50">
        <div className="flex items-center gap-3 sm:gap-4">
          <Avatar
            src={currentUser.avatarUrl || ""}
            name={currentUser.displayName || currentUser.username}
            size="lg"
            className="ring-4 ring-emerald-500/20 shadow-md shrink-0"
          />
          <button
            onClick={() => setShowModal(true)}
            className="flex-1 min-w-0 py-2.5 sm:py-3 px-4 sm:px-5 bg-gradient-to-r from-zinc-100 to-zinc-50 dark:from-zinc-700 dark:to-zinc-800 hover:from-zinc-200 hover:to-zinc-100 dark:hover:from-zinc-600 dark:hover:to-zinc-700 text-zinc-600 dark:text-zinc-300 text-left rounded-full transition-all duration-200 text-sm sm:text-base font-medium shadow-sm border border-zinc-200 dark:border-zinc-600 truncate"
          >
            {t("post.whatsOnMind", { defaultValue: "Bạn đang nghĩ gì?" })}
          </button>
        </div>

        {/* Quick actions */}
        <div className="flex items-center gap-3 mt-4 pt-4 border-t border-zinc-200 dark:border-zinc-700">
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 font-medium transition-colors text-sm"
          >
            <ImageIcon size={20} />
            <span>Ảnh</span>
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-teal-50 dark:hover:bg-teal-900/20 text-teal-600 dark:text-teal-400 font-medium transition-colors text-sm"
          >
            <Video size={20} />
            <span>Video</span>
          </button>
        </div>
      </div>

      {/* Modal - Redesigned */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white dark:bg-zinc-800 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-zinc-200 dark:border-zinc-700">
            {/* Header */}
            <div className="p-6 border-b border-zinc-200 dark:border-zinc-700 flex items-center justify-between shrink-0 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-zinc-800 dark:to-zinc-800">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                {t("feed.createPost", { defaultValue: "Tạo bài viết" })}
              </h2>
              <button
                onClick={handleClose}
                disabled={isSubmitting || uploading}
                className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-2 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-full transition-all disabled:opacity-50"
              >
                <X size={24} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {/* User info row */}
              <div className="flex items-center gap-4">
                <Avatar
                  src={currentUser.avatarUrl || ""}
                  name={currentUser.displayName || currentUser.username}
                  size="xl"
                  className="w-14 h-14 ring-4 ring-emerald-500/20 shadow-md"
                />
                <div>
                  <p className="font-bold text-zinc-900 dark:text-white text-lg">
                    {currentUser.displayName || currentUser.username || "User"}
                  </p>

                  {/* Custom visibility selector */}
                  <div className="mt-2 relative inline-block">
                    <button
                      type="button"
                      onClick={() => {
                        const options = ["PUBLIC", "FOLLOWERS", "PRIVATE"];
                        const currentIndex = options.indexOf(visibility);
                        const nextIndex = (currentIndex + 1) % options.length;
                        setVisibility(options[nextIndex]);
                      }}
                      disabled={isSubmitting || uploading}
                      className="flex items-center gap-2 px-3 py-1.5 bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 rounded-lg transition-colors cursor-pointer font-medium text-sm text-zinc-700 dark:text-zinc-200 disabled:opacity-50"
                    >
                      {visibility === "PUBLIC" && (
                        <>
                          <Globe
                            size={16}
                            className="text-green-600 dark:text-green-400"
                          />
                          <span>{t("post.public", { defaultValue: "Công khai" })}</span>
                        </>
                      )}
                      {visibility === "FOLLOWERS" && (
                        <>
                          <Users
                            size={16}
                            className="text-teal-600 dark:text-teal-400"
                          />
                          <span>{t("post.followers", { defaultValue: "Người theo dõi" })}</span>
                        </>
                      )}
                      {visibility === "PRIVATE" && (
                        <>
                          <Lock
                            size={16}
                            className="text-orange-600 dark:text-orange-400"
                          />
                          <span>{t("post.onlyMe", { defaultValue: "Chỉ mình tôi" })}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Content textarea */}
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={t("post.whatsOnMind", { defaultValue: "Bạn đang nghĩ gì?" })}
                disabled={isSubmitting || uploading}
                className="w-full min-h-[140px] p-4 bg-zinc-50 dark:bg-zinc-900/50 text-zinc-800 dark:text-white text-lg resize-none focus:outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500 rounded-2xl border-2 border-transparent focus:border-emerald-500/50 transition-all disabled:opacity-50"
              />

              {/* Video preview */}
              {videoPreview && (
                <div className="relative rounded-2xl overflow-hidden bg-black group border-2 border-zinc-200 dark:border-zinc-700">
                  <video
                    ref={videoPreviewRef}
                    src={videoPreview.url}
                    className="w-full max-h-[400px] object-contain"
                    onClick={toggleVideoPreview}
                    onEnded={() => setIsVideoPlaying(false)}
                  />

                  {/* Video controls overlay */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={toggleVideoPreview}
                      className="bg-black/70 backdrop-blur-sm text-white p-4 rounded-full hover:bg-black/80 transition-all"
                    >
                      {isVideoPlaying ? (
                        <Pause size={32} />
                      ) : (
                        <Play size={32} />
                      )}
                    </button>
                  </div>

                  {/* Remove button */}
                  <button
                    onClick={handleRemoveVideo}
                    disabled={isSubmitting || uploading}
                    className="absolute top-3 right-3 bg-red-500 text-white p-2 rounded-full hover:bg-red-600 disabled:opacity-50 shadow-lg transition-all"
                    title="Xóa video"
                  >
                    <Trash2 size={20} />
                  </button>

                  {/* File info */}
                  <div className="absolute bottom-3 left-3 bg-black/70 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg text-sm font-medium">
                    {videoPreview.file.name}
                  </div>
                </div>
              )}

              {/* Image previews */}
              {mediaUrls.length > 0 && (
                <div className="grid gap-3 grid-cols-2">
                  {mediaUrls.map((media, i) => (
                    <div
                      key={i}
                      className="relative group rounded-xl overflow-hidden border-2 border-zinc-200 dark:border-zinc-700 shadow-md"
                    >
                      <ImageWithFallback
                        src={media.url}
                        alt={`Preview ${i + 1}`}
                        className="w-full h-48"
                      />
                      <button
                        onClick={() => handleRemoveMedia(i)}
                        disabled={isSubmitting || uploading}
                        className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full hover:bg-red-600 disabled:opacity-50 shadow-lg opacity-0 group-hover:opacity-100 transition-all"
                        title="Xóa ảnh"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Media upload section - Redesigned */}
              <div className="p-5 bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-zinc-900 dark:to-zinc-800 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-600">
                <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300 mb-4">
                  Thêm vào bài viết
                </p>

                <div className="flex flex-wrap gap-3 items-center">
                  {/* Image upload button */}
                  <label className="flex items-center gap-2.5 px-5 py-3 bg-white dark:bg-zinc-700 hover:bg-emerald-50 dark:hover:bg-zinc-600 border-2 border-zinc-200 dark:border-zinc-600 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-xl cursor-pointer transition-all shadow-sm group">
                    <ImageIcon
                      size={22}
                      className="text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform"
                    />
                    <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                      {t("post.addPhoto", { defaultValue: "Ảnh" })}
                    </span>
                    <input
                      ref={imageFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      onChange={handleImageUpload}
                      disabled={isSubmitting || uploading || videoPreview}
                      className="hidden"
                    />
                  </label>

                  {/* Video upload button */}
                  <label className="flex items-center gap-2.5 px-5 py-3 bg-white dark:bg-zinc-700 hover:bg-teal-50 dark:hover:bg-zinc-600 border-2 border-zinc-200 dark:border-zinc-600 hover:border-teal-500 dark:hover:border-teal-500 rounded-xl cursor-pointer transition-all shadow-sm group">
                    <Video
                      size={22}
                      className="text-teal-600 dark:text-teal-400 group-hover:scale-110 transition-transform"
                    />
                    <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                      Video
                    </span>
                    <input
                      ref={videoFileInputRef}
                      type="file"
                      accept="video/*"
                      onChange={handleVideoSelect}
                      disabled={
                        isSubmitting ||
                        uploading ||
                        videoPreview ||
                        mediaUrls.length > 0
                      }
                      className="hidden"
                    />
                  </label>

                  {/* Upload progress indicator */}
                  {uploading && (
                    <div className="flex items-center gap-2.5 px-5 py-3 bg-emerald-50 dark:bg-emerald-900/30 rounded-xl border-2 border-emerald-200 dark:border-emerald-700">
                      <Loader2
                        size={20}
                        className="animate-spin text-emerald-600 dark:text-emerald-400"
                      />
                      <div className="text-sm">
                        <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                          Đang tải lên... {uploadProgress}%
                        </p>
                        {uploadingFile && (
                          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5 truncate max-w-[200px]">
                            {uploadingFile}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {imageUploadError && (
                  <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">
                    {imageUploadError}
                  </p>
                )}

                {/* Hints */}
                <div className="mt-3 text-xs text-zinc-500 dark:text-zinc-400 space-y-1">
                  <p>• Ảnh: JPEG, PNG, WebP, GIF (tối đa 10 MB mỗi file)</p>
                  <p>• Video: MP4, MOV, AVI (tối đa 100 MB)</p>
                  {videoPreview && (
                    <p className="text-teal-600 dark:text-teal-400">
                      • Chỉ có thể đăng 1 video mỗi bài
                    </p>
                  )}
                  {mediaUrls.length > 0 && (
                    <p className="text-emerald-600 dark:text-emerald-400">
                      • Không thể thêm video khi đã có ảnh
                    </p>
                  )}
                </div>
              </div>

              {/* Hashtag input - Redesigned */}
              <div className="p-4 bg-zinc-50 dark:bg-zinc-900/50 rounded-2xl border-2 border-zinc-200 dark:border-zinc-700 focus-within:border-emerald-500 dark:focus-within:border-emerald-500 transition-all">
                <div className="flex items-center gap-2 flex-wrap min-h-[40px]">
                  <Hash size={20} className="text-emerald-500 flex-shrink-0" />
                  {hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-emerald-100 to-teal-100 dark:from-emerald-900/40 dark:to-teal-900/40 text-emerald-700 dark:text-emerald-300 rounded-full text-sm font-semibold shadow-sm"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeHashtag(tag)}
                        className="text-emerald-500 dark:text-emerald-400 hover:text-red-500 dark:hover:text-red-400 leading-none font-bold transition-colors"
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
                      hashtags.length === 0 ? "Thêm hashtag (Enter)" : ""
                    }
                    disabled={isSubmitting || uploading}
                    className="flex-1 min-w-[150px] bg-transparent text-base outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500 disabled:opacity-50 dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Footer - Redesigned */}
            <div className="p-6 border-t border-zinc-200 dark:border-zinc-700 flex justify-end gap-3 shrink-0 bg-zinc-50 dark:bg-zinc-900/50">
              <button
                onClick={handleClose}
                disabled={isSubmitting || uploading}
                className="px-6 py-3 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl transition-all disabled:opacity-50 font-semibold"
              >
                {t("common.cancel", { defaultValue: "Hủy" })}
              </button>
              <button
                onClick={handleSubmit}
                disabled={
                  isSubmitting ||
                  uploading ||
                  (!content.trim() && mediaUrls.length === 0 && !videoPreview)
                }
                className="px-8 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-all font-bold shadow-lg hover:shadow-xl disabled:hover:shadow-lg transform hover:scale-105 disabled:hover:scale-100"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 size={20} className="animate-spin" />
                    {t("post.posting", { defaultValue: "Đang đăng..." })}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Sparkles size={20} />
                    {t("post.post", { defaultValue: "Đăng bài" })}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
