import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Paperclip, Send, Smile, X } from "lucide-react";
import chat from "../../services/chatService";
import ws from "../../services/websocketService";
import { EMOJI_LIST, chatPayload, renderAttachmentPreview, useChatAttachments } from "./MessageBody";

export function EmojiPicker({ pick }) {
  return <div className="grid grid-cols-5 gap-1 rounded-2xl p-2 bg-white/90 dark:bg-zinc-800/90 shadow-md">
    {EMOJI_LIST.map(emoji => <button type="button" key={emoji} onClick={() => pick(emoji)}
      className="p-1 rounded-lg hover:bg-emerald-500/15">{emoji}</button>)}
  </div>;
}

export default function ThreadComposer({ root, quote, cancelQuote, sent, disabled }) {
  const { t } = useTranslation();
  const { attachments, setAttachments, uploadingFile, fileInputRef, attachmentUploadError, handleFileSelect } = useChatAttachments();
  const [text, setText] = useState("");
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    if (!picker) return;
    const dismiss = e => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setPicker(false);
      }
    };
    window.addEventListener("keydown", dismiss, true);
    return () => window.removeEventListener("keydown", dismiss, true);
  }, [picker]);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const input = useRef();
  const attempt = useRef();
  const typing = useRef();
  const { id, conversationId: cid } = root;
  const stopTyping = () => {
    if (typing.current) ws.sendTyping(cid, false, id);
    clearTimeout(typing.current);
    typing.current = null;
  };

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener("offline", update);
    window.addEventListener("online", update);
    return () => {
      window.removeEventListener("offline", update);
      window.removeEventListener("online", update);
      stopTyping();
    };
  }, [cid, id]);
  useEffect(() => {
    if (!disabled && !sending) input.current?.focus({ preventScroll: true });
  }, [quote, disabled, sending]);

  const ready = !disabled && !sending && !uploadingFile && !offline && (text.trim() || attachments.length);
  async function send(event) {
    event.preventDefault();
    if (!ready) return;
    stopTyping();
    setPicker(false);
    setSending(true);
    const payload = chatPayload(text.trim(), attachments, quote);
    const fingerprint = JSON.stringify(payload);
    if (fingerprint !== attempt.current?.fingerprint) {
      const key = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
      attempt.current = { fingerprint, key };
    }
    try {
      const { data } = await chat.sendMessage(cid, { ...payload, threadRootId: id, clientMessageId: attempt.current.key });
      sent(data);
      setText("");
      setAttachments([]);
      cancelQuote();
      setFailed(false);
      attempt.current = null;
    } catch {
      setFailed(true);
    } finally { setSending(false); }
  }

  return <form onSubmit={send} className="relative shrink-0 border-t border-zinc-200/70 dark:border-zinc-800/80 bg-white/60 dark:bg-zinc-900/60 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
    {quote && <div className="flex gap-2 border-l-2 border-emerald-500 px-2 text-xs mb-2">
      <span className="flex-1 truncate">{quote.senderDisplayName} · {quote.content || t("threads.attachment")}</span>
      <button type="button" aria-label={t("threads.cancel")} onClick={cancelQuote}><X size={16} /></button>
    </div>}
    {attachments.length > 0 && <div className="flex gap-2 overflow-x-auto pb-2">
      {attachments.map(a => <div key={a._tempId} className="relative shrink-0">
        {a.uploading ? <Loader2 className="animate-spin" /> : renderAttachmentPreview(a)}
        <button type="button" disabled={sending} title={t("threads.remove")} className="absolute top-0 right-0 rounded-full bg-zinc-900/80 text-white"
          onClick={() => setAttachments(prev => prev.filter(item => item !== a))}><X size={16} /></button>
      </div>)}
    </div>}
    {(offline || failed || attachmentUploadError) && <p role="alert" className="mb-2 text-xs text-rose-700 dark:text-rose-300">
      {offline ? t("threads.offline") : failed ? t("threads.sendError") : attachmentUploadError}
    </p>}
    {picker && <div className="absolute bottom-full left-3 z-10" ><EmojiPicker pick={emoji => { setText(text + emoji); setPicker(false); input.current.focus(); }} /></div>}
    <fieldset disabled={disabled || sending} className="flex gap-1 items-end min-w-0 disabled:opacity-60">
      <button type="button" title={t("messages.attach")} className="p-2 hover:text-emerald-600" disabled={uploadingFile || attachments.length >= 10}
        onClick={() => fileInputRef.current.click()}><Paperclip size={20} /></button>
      <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" multiple
        accept="image/jpeg,image/png,image/webp,image/gif,video/*,.pdf,.docx,.doc,.zip,.rar" />
      <button type="button" title={t("threads.emoji")} className="p-2 hover:text-emerald-600" onClick={() => setPicker(!picker)}><Smile size={20} /></button>
      <textarea ref={input} rows={2} value={text} maxLength={10000} placeholder={t("threads.replyPlaceholder")}
        className="min-w-0 flex-1 resize-none rounded-xl border border-zinc-200/80 bg-white/60 dark:bg-zinc-900/50 dark:border-zinc-700 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500/40"
        onChange={event => {
          setText(event.target.value);
          if (!typing.current) ws.sendTyping(cid, true, id);
          clearTimeout(typing.current);
          typing.current = setTimeout(stopTyping, 2200);
        }}
        onKeyDown={event => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) send(event);
        }} />
      <button type="submit" disabled={!ready} title={failed ? t("threads.retry") : t("threads.send")}
        className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40">
        {sending ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
      </button>
    </fieldset>
  </form>;
}
