import { useCallback, useEffect, useRef, useState } from "react";
import chat from "../../services/chatService";
import ws from "../../services/websocketService";

// One subscription on the existing personal queue, independent of the selected thread.
export function useThreadEvents(onEvent, onReconnect) {
  const current = useRef();
  current.current = { onEvent, onReconnect };
  useEffect(() => {
    const receive = (event) => current.current.onEvent(event);
    const reconnect = () => current.current.onReconnect();
    const remove = ws.onReconnect(reconnect);
    ws.addListener("message", receive);
    window.addEventListener("online", reconnect);
    return () => {
      remove();
      ws.removeListener("message", receive);
      window.removeEventListener("online", reconnect);
    };
  }, []);
}

export function useThreads(cid, messages, setMessages) {
  const [selected, select] = useState(null);
  const [revision, refresh] = useState(0);
  const [notice, setNotice] = useState(null);
  const [unread, setUnread] = useState(false);
  const pending = useRef(new Set());
  const timer = useRef();
  const scope = useRef(0);
  const latest = useRef(new Map());
  const reload = useCallback((id) => {
    const generation = scope.current;
    if (id) pending.current.add(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      refresh(n => n + 1);
      const roots = Array.from(pending.current);
      pending.current.clear();
      if (!cid || !roots.length) return;
      const batch = Symbol();
      roots.forEach(root => latest.current.set(root, batch));
      try {
        const results = [];
        for (let i = 0; i < roots.length; i += 100) {
          const { data } = await chat.getThreadSummaries(cid, roots.slice(i, i + 100));
          results.push(...data);
        }
        if (generation !== scope.current) return;
        const valid = new Set(roots.filter(root => latest.current.get(root) === batch));
        valid.forEach(root => latest.current.delete(root));
        const map = new Map(results.map(item => [item.rootId, item]));
        const update = msg => msg?.conversationId === cid && valid.has(msg.id)
          ? { ...msg, thread: map.get(msg.id) } : msg;
        setMessages(prev => prev.map(update));
        select(update);
      } catch { /* Reconcile from the server on reconnect. */ }
    }, 100);
  }, [cid, setMessages]);

  useEffect(() => () => {
    scope.current++;
    latest.current.clear();
    clearTimeout(timer.current);
    pending.current.clear();
  }, [cid]);

  useEffect(() => {
    let active = true;
    chat.getThreads({ unreadOnly: true, size: 1 }).then(({ data }) => {
      if (active) setUnread(data.content.length > 0);
    }).catch(() => {});
    return () => { active = false; };
  }, [revision]);

  useEffect(() => {
    const notify = event => {
      if (event?.type === "thread:notification" && event.threadRootId !== selected?.id) setNotice(event);
    };
    ws.addListener("notification", notify);
    return () => ws.removeListener("notification", notify);
  }, [selected?.id]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timeout);
  }, [notice]);

  useThreadEvents(event => {
    if (!event || event.type === "thread:typing") return;
    if (event.type === "thread:revoked") {
      if (event.conversationId === cid) select(null);
      reload();
      return;
    }
    if (event.threadRootId) {
      reload(event.conversationId === cid ? event.threadRootId : null);
    } else if (["unsent", "deleted", "edited", "reaction"].includes(event.type)) {
      reload();
      if (event.messageId === selected?.id) {
        select(event.type === "deleted" ? null : { ...event.message, thread: selected.thread });
      }
    }
  }, () => {
    messages.forEach(m => pending.current.add(m.id));
    reload();
  });

  return { selected: selected?.conversationId === cid ? selected : null, select, reload, revision, notice, unread };
}

export function mergeReplies(rows, change, type) {
  const removed = type === "thread:deleted" || type === "thread:unsent";
  const next = rows.filter(m => m.id !== change.id).map(m => {
    if (m.replyToMessageId !== change.id) return m;
    return { ...m, replyToMessage: removed ? { isDeletedForEveryone: true } : change };
  });
  if (!removed && (type === "thread:new" || rows.some(m => m.id === change.id))) next.push(change);
  return next.sort((a, b) => a.id.localeCompare(b.id));
}
