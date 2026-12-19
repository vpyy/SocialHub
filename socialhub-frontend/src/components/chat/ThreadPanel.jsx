import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Bell, BellOff, Check, Loader2, MessagesSquare, Pencil, Reply, Smile, Trash2, Undo2, X } from "lucide-react";
import Avatar from "../ui/Avatar";
import { MessageBody } from "./MessageBody";
import ThreadComposer, { EmojiPicker } from "./ThreadComposer";
import { useThreadEvents, mergeReplies } from "./useThreads";
import chat from "../../services/chatService";

const button = "rounded-xl p-1.5 hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 focus-visible:ring-2 ring-emerald-500";
const time = (date, lang) => new Date(date).toLocaleString(lang, { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });

function Reactions({ msg, react }) {
  const counts = {};
  for (const emoji of Object.values(msg.reactions || {})) counts[emoji] = (counts[emoji] || 0) + 1;
  return <div className="flex flex-wrap gap-1">
    {Object.entries(counts).map(([emoji, count]) => <button key={emoji} onClick={() => react(msg, emoji)}
      className="mt-1 rounded-full bg-emerald-500/10 px-2 text-xs">{emoji} {count}</button>)}
  </div>;
}

export default function ThreadPanel({ selected, uid, title, close, jump, reload, syncRoot, modalOpen }) {
  const { t, i18n } = useTranslation();
  const reduce = useReducedMotion();
  const { id, conversationId: cid } = selected;
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [savingFollow, setSavingFollow] = useState(false);
  const [typing, setTyping] = useState(false);
  const [quote, setQuote] = useState(null);
  const [action, setAction] = useState(null);
  const [edit, setEdit] = useState("");
  const list = useRef();
  const near = useRef(true);
  const scroll = useRef(null);
  const version = useRef(0);
  const queued = useRef(null);
  const lastRead = useRef();
  const typingTimer = useRef();
  const root = detail?.root || selected;
  const replies = detail?.replies || [];
  const last = replies.at(-1)?.id;

  function change(msg, type) {
    if (type === "thread:new" && near.current) scroll.current = "end";
    if (type === "thread:edited") setQuote(prev => prev?.id === msg.id ? msg : prev);
    if (type === "thread:deleted" || type === "thread:unsent") {
      setQuote(prev => prev?.id === msg.id ? null : prev);
      setAction(prev => prev?.id === msg.id ? null : prev);
    }
    if (queued.current) queued.current.push({ msg, type });
    setDetail(prev => prev && { ...prev, replies: mergeReplies(prev.replies, msg, type) });
  }

  async function load(before) {
    const seq = ++version.current;
    const distance = before ? list.current.scrollHeight - list.current.scrollTop : null;
    queued.current = [];
    setError(false);
    setLoading(true);
    try {
      const { data } = await chat.getThread(cid, id, before);
      if (seq !== version.current) return;
      if (!before) syncRoot(data.root);
      const events = queued.current;
      queued.current = null;
      if (before) scroll.current = distance;
      else if (near.current) scroll.current = "end";
      setDetail(prev => {
        const rows = before ? [...data.replies, ...prev.replies] : data.replies;
        return { ...data, replies: events.reduce((all, e) => mergeReplies(all, e.msg, e.type), rows) };
      });
    } catch (err) {
      if (seq !== version.current) return;
      if ([403, 404].includes(err.response?.status)) { close(); return; }
      queued.current = null;
      setError(true);
    } finally { if (seq === version.current) setLoading(false); }
  }

  useEffect(() => {
    load();
    return () => { version.current++; clearTimeout(typingTimer.current); };
  }, [id]);

  useEffect(() => {
    setDetail(prev => {
      if (!prev) return prev;
      const fresh = prev.root.isDeletedForEveryone ||
        (prev.root.editedAt && (!selected.editedAt || selected.editedAt < prev.root.editedAt));
      return { ...prev, root: fresh ? { ...prev.root, thread: selected.thread } : selected };
    });
  }, [selected]);

  useThreadEvents(e => {
    if (e?.conversationId !== cid) return;
    if (!e.threadRootId && e.messageId === id && e.type === "unsent") {
      setAction(null);
      setDetail(prev => prev && { ...prev, root: { ...e.message, thread: prev.root.thread } });
    }
    if (e.threadRootId !== id) return;
    if (e.type === "thread:typing") {
      clearTimeout(typingTimer.current);
      setTyping(e.data.typing);
      typingTimer.current = setTimeout(() => setTyping(false), 3500);
    } else if (e.message) {
      change(e.message, e.type);
    }
  }, () => { lastRead.current = null; load(); });

  function markRead() {
    if (document.hidden || !last || !near.current || lastRead.current === last) return;
    lastRead.current = last;
    chat.markThreadRead(cid, id, last).then(() => reload(id)).catch(() => { lastRead.current = null; });
  }

  useLayoutEffect(() => {
    const el = list.current;
    if (scroll.current != null) {
      el.scrollTop = scroll.current === "end" ? el.scrollHeight : el.scrollHeight - scroll.current;
      scroll.current = null;
    }
  }, [detail]);

  useEffect(() => {
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [last, loading]);

  useEffect(() => {
    const key = e => {
      if (e.key !== "Escape" || modalOpen || e.defaultPrevented) return;
      if (action) setAction(null);
      else if (quote) setQuote(null);
      else close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close, action, quote, modalOpen]);

  useEffect(() => {
    const viewport = window.visualViewport;
    const resize = () => {
      const el = list.current?.parentElement;
      if (el) el.style.setProperty("--keyboard", Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + "px");
    };
    viewport?.addEventListener("resize", resize);
    return () => viewport?.removeEventListener("resize", resize);
  }, []);

  async function operate(msg, type, emoji) {
    try {
      setError(false);
      if (type === "follow") {
        setSavingFollow(true);
        const follow = !root.thread?.following;
        await chat.followThread(cid, id, follow);
        setDetail(prev => ({ ...prev, root: { ...prev.root, thread: { ...prev.root.thread, following: follow } } }));
      } else {
        const methods = {
          edited: () => chat.editMessage(cid, msg.id, edit.trim()),
          deleted: () => chat.deleteMessage(cid, msg.id),
          unsent: () => chat.unsendMessage(cid, msg.id),
          reaction: () => msg.reactions?.[uid] === emoji
            ? chat.removeReaction(cid, msg.id) : chat.addReaction(cid, msg.id, emoji),
        };
        const { data } = await methods[type]();
        if (msg.id === id) setDetail(prev => ({ ...prev, root: { ...prev.root, reactions: data.reactions } }));
        else change(data || msg, "thread:" + type);
      }
      setAction(null);
      reload(id);
    } catch { setError(true); } finally { if (type === "follow") setSavingFollow(false); }
  }

  const react = (msg, emoji) => operate(msg, "reaction", emoji);
  const following = root.thread?.following;
  const count = detail?.hasMore ? root.thread?.replyCount ?? replies.length : detail ? replies.length : selected.thread?.replyCount || 0;
  return <motion.aside aria-label={t("threads.title")}
    initial={{ opacity: 0, x: reduce ? 0 : 16 }} animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: reduce ? 0 : 12 }} transition={{ duration: reduce ? 0 : 0.18 }}
    className="absolute inset-y-0 right-0 bottom-[var(--keyboard,0px)] z-30 flex w-full sm:w-[400px] max-w-full min-h-0 flex-col overflow-hidden rounded-3xl border border-zinc-200/70 bg-white/95 shadow-xl shadow-zinc-950/10 backdrop-blur-2xl dark:border-zinc-800/80 dark:bg-zinc-900/95 text-zinc-900 dark:text-zinc-100 min-[1400px]:static min-[1400px]:w-[clamp(360px,27vw,480px)] min-[1400px]:shrink-0 min-[1400px]:bg-white/75 min-[1400px]:dark:bg-zinc-900/70">
    <header className="flex items-center gap-2 border-b border-zinc-200/70 dark:border-zinc-800/80 px-4 py-3">
      <button className={button + " sm:hidden"} onClick={close} title={t("threads.backToConversation")}><ArrowLeft size={20} /></button>
      <div className="flex-1 min-w-0">
        <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">{title}</p>
        <h2 className="font-semibold leading-tight">{t("threads.title")}</h2>
      </div>
      {detail && count > 0 && <button className={button + (following ? " text-emerald-700 dark:text-emerald-400 bg-emerald-500/10" : "")}
          disabled={savingFollow} title={following ? t("threads.unfollow") : t("threads.follow")} aria-pressed={!!following}
        onClick={() => operate(root, "follow")}>{following ? <Bell size={20} /> : <BellOff size={20} />}</button>}
      <button className={button + " hidden sm:block"} title={t("threads.close")} onClick={close}><X size={20} /></button>
    </header>
    {error && <button role="alert" className="p-2 text-sm text-rose-700 dark:text-rose-300" onClick={() => load()}>
      {t("threads.loadError")} · {t("threads.retry")}
    </button>}
    <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 [overflow-anchor:none] [overflow-wrap:anywhere]"
      onScroll={({ currentTarget: el }) => {
        near.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
        if (near.current) markRead();
      }}>
      <article className="p-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/5">
        <button onClick={jump} title={t("threads.backToConversation")} className="flex w-full items-center gap-2 mb-2 text-left">
          <Avatar name={root.senderDisplayName} src={root.senderAvatarUrl} size="sm" />
          <strong className="truncate text-sm">{root.senderDisplayName}</strong>
          <time className="ml-auto shrink-0 text-[11px] text-zinc-600 dark:text-zinc-400">{time(root.createdAt, i18n.language)}</time>
        </button>
        {root.isDeletedForEveryone ? <p className="text-sm italic">{t("threads.rootMessageDeleted")}</p>
          : <><MessageBody msg={root} /><Reactions msg={root} react={react} /></>}
      </article>
      <div className="flex items-center gap-2 my-5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
        <span className="flex-1 h-px bg-zinc-400/30" />{t("threads.replyCount", { count })}<span className="flex-1 h-px bg-zinc-400/30" />
      </div>
      {loading && !detail && <Loader2 className="mx-auto animate-spin" />}
      {detail?.hasMore && <button disabled={loading} className="w-full text-center text-emerald-700 dark:text-emerald-400 text-sm mb-4"
        onClick={() => load(replies[0]?.id)}>{t("threads.older")}</button>}
      {!loading && !error && !replies.length && <div className="text-center my-10 text-sm text-zinc-600 dark:text-zinc-400">
        <MessagesSquare size={30} className="mx-auto mb-3 text-emerald-600" />
        <p className="font-semibold">{t("threads.noReplies")}</p>
        {!root.isDeletedForEveryone && <p>{t("threads.startThread")}</p>}
      </div>}
      {replies.map(msg => {
        const mine = msg.senderId === uid;
        const current = action?.id === msg.id ? action.type : null;
        const choose = type => setAction(current === type ? null : { id: msg.id, type });
        return <article key={msg.id} className={"group flex gap-2 mb-3 " + (mine ? "flex-row-reverse" : "")}>
          {!mine && <Avatar size="sm" name={msg.senderDisplayName} src={msg.senderAvatarUrl} />}
          <div className={"flex flex-col min-w-0 max-w-[85%] " + (mine ? "items-end" : "items-start")}>
            <div className="text-xs mb-1 text-zinc-600 dark:text-zinc-400">
              {!mine && <strong className="mr-2">{msg.senderDisplayName}</strong>}
              <time>{time(msg.createdAt, i18n.language)}</time>
            </div>
            <div className={"max-w-full rounded-2xl px-3.5 py-2.5 " + (mine
              ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white"
              : "bg-white/80 dark:bg-white/10")}>
              {current === "edited" ? <textarea autoFocus className="w-full p-1 rounded-xl text-zinc-900" maxLength={10000}
                value={edit} onChange={e => setEdit(e.target.value)} /> : <MessageBody msg={msg} isMe={mine} />}
            </div>
            <Reactions msg={msg} react={react} />
            {current === "reaction" && <EmojiPicker pick={emoji => react(msg, emoji)} />}
            {current && current !== "reaction" ? <div className="flex gap-1 items-center text-xs">
              {current === "deleted" && t("messages.confirmDelete")}
              {current === "unsent" && t("messages.confirmUnsend")}
              <button title={t("threads.confirm")} disabled={current === "edited" && !edit.trim()}
                className={button} onClick={() => operate(msg, current)}><Check size={16} /></button>
              <button title={t("threads.cancel")} className={button} onClick={() => setAction(null)}><X size={16} /></button>
            </div> : <div className="flex flex-wrap text-zinc-600 dark:text-zinc-400 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
              <button className={button} title={t("messages.addReaction")} onClick={() => choose("reaction")}><Smile size={16} /></button>
              <button className={button} title={t("messages.reply")} onClick={() => setQuote(msg)}><Reply size={16} /></button>
              {mine && <>
                <button className={button} title={t("common.edit")} onClick={() => { setEdit(msg.content || ""); choose("edited"); }}><Pencil size={16} /></button>
                <button className={button} title={t("messages.unsend")} onClick={() => choose("unsent")}><Undo2 size={16} /></button>
                <button className={button} title={t("messages.delete")} onClick={() => choose("deleted")}><Trash2 size={16} /></button>
              </>}
            </div>}
          </div>
        </article>;
      })}
    </div>
    {typing && <p className="px-4 py-1 text-xs text-emerald-700 dark:text-emerald-400">{t("threads.typing")}</p>}
    <ThreadComposer root={root} quote={quote} cancelQuote={() => setQuote(null)}
      disabled={!detail || (root.isDeletedForEveryone && !count)}
      sent={msg => { change(msg, "thread:new"); reload(id); }} />
  </motion.aside>;
}
