import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, MessagesSquare } from "lucide-react";
import Avatar from "../ui/Avatar";
import GroupAvatar from "../GroupAvatar";
import chat from "../../services/chatService";

function activityTime(date, lang) {
  const value = new Date(date);
  const minutes = Math.round((value - Date.now()) / 60000);
  if (minutes === 0) return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(0, "second");
  if (Math.abs(minutes) < 60) return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(minutes, "minute");
  return value.toLocaleString(lang, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function ThreadSummary({ msg, conversation, onOpen }) {
  const { t, i18n } = useTranslation();
  const summary = msg.thread;
  if (!summary?.replyCount) return null;
  return <button onClick={onOpen} className="mt-1 flex flex-wrap items-center gap-1.5 rounded-xl p-1 text-left text-xs text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400">
    <span className="flex -space-x-2">
      {summary.recentParticipantIds.map(id => {
        const person = conversation?.participants?.find(p => p.userId === id);
        return <Avatar key={id} name={person?.displayName} src={person?.avatarUrl} size="xs" />;
      })}
    </span>
    <span>
      <strong>{t("threads.replyCount", { count: summary.replyCount })}</strong>
      <span className="block text-[11px] text-zinc-600 dark:text-zinc-400">{t("threads.lastReply")} {activityTime(summary.lastReplyAt, i18n.language)}</span>
    </span>
    {summary.unreadCount > 0 && <span className="rounded-full bg-emerald-700 px-1.5 text-white">{summary.unreadCount}</span>}
  </button>;
}

export default function ThreadList({ uid, revision, onOpen, selected }) {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    chat.getThreads({ page, unreadOnly: filter === "unread", followingOnly: filter === "following" })
      .then(({ data }) => {
        if (!active) return;
        setItems(data.content);
        setMore(data.hasMore);
        if (page && !data.content.length) setPage(page - 1);
      }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, filter, revision, retry]);

  return <div className="min-h-0 flex flex-1 flex-col p-2 text-zinc-900 dark:text-zinc-100">
    <div className="flex gap-1 pb-2 text-xs">
      {["all", "unread", "following"].map(key => (
        <button key={key} onClick={() => { setFilter(key); setPage(0); setItems([]); }}
          aria-pressed={filter === key} className="flex-1 rounded-xl p-1.5 hover:bg-emerald-500/10 aria-pressed:bg-emerald-500/15 aria-pressed:text-emerald-700 dark:aria-pressed:text-emerald-400">
          {t("threads." + key)}
        </button>
      ))}
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto space-y-2">
      {error && <button className="p-3 text-sm" onClick={() => setRetry(n => n + 1)}>{t("threads.loadError")} · {t("threads.retry")}</button>}
      {!loading && !error && !items.length && <p className="p-5 text-center text-sm">{t("threads.emptyList")}</p>}
      {items.map(({ root, conversation, latest }) => {
        const peer = conversation.participants.find(p => p.userId !== uid);
        return <button key={root.id} onClick={() => onOpen(root, conversation)} aria-pressed={root.id === selected}
          className="flex w-full items-start gap-2 rounded-2xl p-3 text-left text-sm bg-white/50 dark:bg-zinc-900/75 hover:bg-emerald-500/10 aria-pressed:ring-1 ring-inset ring-emerald-500/60">
          {conversation.isGroup ? <GroupAvatar conversation={conversation} size="sm" /> : <Avatar name={peer?.displayName} src={peer?.avatarUrl} size="sm" />}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1 font-semibold">
              <span className="truncate">{conversation.groupName || peer?.displayName}</span>
              <MessagesSquare className="ml-auto shrink-0 text-emerald-600" size={16} />
              {root.thread.unreadCount > 0 && <span className="rounded-full px-1.5 bg-emerald-700 text-white text-xs">{root.thread.unreadCount}</span>}
            </div>
            <p className="truncate">{root.isDeletedForEveryone ? t("threads.rootMessageDeleted") : root.content || t("threads.attachment")}</p>
            <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">{latest.senderDisplayName} · {latest.content || t("threads.attachment")}</p>
            <time className="text-[11px] text-emerald-700 dark:text-emerald-400">{activityTime(latest.createdAt, i18n.language)}</time>
          </div>
        </button>;
      })}
      {loading && !items.length && <Loader2 className="mx-auto mt-4 animate-spin" />}
    </div>
    <div className="flex justify-between p-2 text-sm">
      {page > 0 && <button onClick={() => setPage(page - 1)}>{t("threads.previous")}</button>}
      {more && <button className="ml-auto" onClick={() => setPage(page + 1)}>{t("threads.next")}</button>}
    </div>
  </div>;
}
