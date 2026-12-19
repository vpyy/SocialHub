import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { File, FileText, FileVideo, Package } from "lucide-react";
import SharedPostCard from "../SharedPostCard";
import ImageWithFallback from "../ui/ImageWithFallback";
import chatService from "../../services/chatService";
import { getImageUploadError, validateImageFile } from "../../utils/imageUpload";

export const EMOJI_LIST = [
  "\u{1F44D}",
  "\u2764\uFE0F",
  "\u{1F602}",
  "\u{1F62E}",
  "\u{1F622}",
  "\u{1F621}",
  "\u{1F389}",
  "\u{1F525}",
  "\u{1F4AF}",
  "\u2728",
];

export function useChatAttachments() {
  const { t } = useTranslation();
  const [attachments, setAttachments] = useState([]);
  const [attachmentUploadError, setAttachmentUploadError] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const invalidImage = files.find(
      (file) =>
        file.type.startsWith("image/") && validateImageFile(file, t),
    );
    if (invalidImage) {
      setAttachmentUploadError(validateImageFile(invalidImage, t));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setAttachmentUploadError("");

    const remaining = 10 - attachments.filter((a) => !a.uploading).length;
    if (remaining <= 0) {
      setAttachmentUploadError(t("messages.maxAttachments"));
      return;
    }
    const toUpload = files.slice(0, remaining);
    const placeholders = toUpload.map((f) => ({
      id: null,
      fileName: f.name,
      fileSize: f.size,
      type: f.type,
      url: null,
      uploading: true,
      _tempId: Math.random().toString(36).slice(2),
    }));
    setAttachments((prev) => [...prev, ...placeholders]);
    setUploadingFile(true);
    const results = await Promise.allSettled(
      toUpload.map(async (file, i) => {
        try {
          const res = await chatService.uploadAttachment(file);
          const data = res?.data ?? res;
          return { ...placeholders[i], ...data, uploading: false };
        } catch (error) {
          if (file.type.startsWith("image/")) {
            setAttachmentUploadError(getImageUploadError(error, t));
          }
          else setAttachmentUploadError(t("threads.uploadError"));
          throw error;
        }
      }),
    );
    setAttachments((prev) => {
      const tempIds = new Set(placeholders.map((p) => p._tempId));
      const without = prev.filter((a) => !tempIds.has(a._tempId));
      const uploaded = results
        .filter((r) => r.status === "fulfilled")
        .map((r) => r.value);
      return [...without, ...uploaded.filter((item) => prev.some((a) => a._tempId === item._tempId))];
    });
    setUploadingFile(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return { attachments, setAttachments, attachmentUploadError, uploadingFile, fileInputRef, handleFileSelect };
}

export function chatPayload(text, readyAtts, replyingTo) {
      return {
        replyToMessageId: replyingTo?.id,
        messageType: "TEXT",
        content: text || null,
        attachments: readyAtts.map((a) => ({
          id: a.id,
          type: a.type,
          url: a.url,
          fileName: a.fileName,
          fileSize: a.fileSize,
          thumbnailUrl: a.thumbnailUrl || null,
        })),
      };
}

  // ── Attachment renderers ──────────────────────────────────────────────

export const renderAttachmentPreview = (att) => {
    const type = (att.type || "").toLowerCase();
    if (type.startsWith("image/") || type === "image") {
      return (
        <ImageWithFallback
          src={att.url}
          alt={att.fileName}
          className="w-24 h-24 rounded-lg"
          iconSize={20}
        />
      );
    }
    if (type.startsWith("video/") || type === "video") {
      return <video src={att.url} controls preload="metadata" className="w-32 h-24 rounded-lg" />;
    }
    const getFileIcon = () => {
      if (type.includes("pdf"))
        return <FileText size={28} className="text-red-500" />;
      if (type.includes("video"))
        return <FileVideo size={28} className="text-emerald-500" />;
      if (type.includes("zip") || type.includes("rar"))
        return <Package size={28} className="text-amber-500" />;
      if (type.includes("doc") || type.includes("word"))
        return <FileText size={28} className="text-teal-500" />;
      return <File size={28} className="text-zinc-500" />;
    };
    return (
      <div className="flex flex-col items-center justify-center w-20 h-20 bg-white/40 dark:bg-white/10 rounded-lg p-1">
        {getFileIcon()}
        <span className="text-[10px] text-zinc-600 dark:text-zinc-300 truncate max-w-full mt-0.5">
          {att.fileName}
        </span>
      </div>
    );
  };

const renderMessageAttachments = (msg) => {
    if (!msg.attachments || msg.attachments.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {msg.attachments.map((a, i) => {
          const type = (a.type || "").toLowerCase();
          if (type.startsWith("image/") || type === "image") {
            return (
              <a key={i} href={a.url} target="_blank" rel="noopener noreferrer">
                <ImageWithFallback
                  src={a.url}
                  alt={a.fileName}
                  className="w-48 h-48 max-w-full rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                />
              </a>
            );
          }
          if (type.startsWith("video/") || type === "video") {
            return <video key={i} controls preload="metadata" className="max-w-full max-h-64 rounded-xl" src={a.url} />;
          }
          const getFileIcon = () => {
            if (type.includes("pdf"))
              return <FileText size={16} className="text-red-500" />;
            if (type.includes("video"))
              return <FileVideo size={16} className="text-emerald-500" />;
            if (type.includes("zip"))
              return <Package size={16} className="text-amber-500" />;
            if (type.includes("doc") || type.includes("word"))
              return <FileText size={16} className="text-teal-500" />;
            return <File size={16} className="text-zinc-500" />;
          };
          return (
            <a
              key={i}
              href={a.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-2 bg-white/30 hover:bg-white/50 dark:hover:bg-white/20 rounded-lg transition-colors"
            >
              {getFileIcon()}
              <span className="text-xs truncate max-w-[120px]">
                {a.fileName}
              </span>
            </a>
          );
        })}
      </div>
    );
  };

export function MessageBody({ msg, isMe }) {
  const { t } = useTranslation();
  if (msg.isDeletedForEveryone || msg.deletedForEveryone) {
    return <p className="text-sm italic">{t("messages.messageRecalled")}</p>;
  }
  const quoted = msg.replyToMessage;
  return <>
    {quoted && <blockquote className="mb-1 border-l-2 border-current pl-2 text-xs line-clamp-3">
      <strong>{quoted.senderDisplayName}</strong>
      <p>{quoted.isDeletedForEveryone ? t("messages.messageRecalled") : quoted.content || t("threads.attachment")}</p>
    </blockquote>}
    {msg.mediaUrl && msg.messageType === "IMAGE" && <ImageWithFallback src={msg.mediaUrl} className="max-w-full rounded-xl" />}
    {msg.mediaUrl && msg.messageType === "VIDEO" && <video controls src={msg.mediaUrl} className="max-w-full rounded-xl" />}
    {msg.fileUrl && <a href={msg.fileUrl} className="underline">{msg.fileName}</a>}
  {/* Text content */}
  {msg.content && (
    <p className="text-sm break-words whitespace-pre-wrap">
      {msg.content}
    </p>
  )}

  {/* Shared post preview */}
  {msg.messageType === "POST" && (
    <div className="mt-2">
      <SharedPostCard
        sharedPost={msg.sharedPost}
        sharedPostId={msg.sharedPostId}
        error={!msg.sharedPost && msg.sharedPostId}
      />
    </div>
  )}

  {/* Attachments */}
  {renderMessageAttachments(msg)}
  {msg.editedAt && (
    <span
      className={
        "text-[10px] mt-0.5 block " +
        (isMe ? "text-emerald-200" : "text-zinc-400")
      }
    >
      {t("messages.edited")}
    </span>
  )}

  </>;
}
