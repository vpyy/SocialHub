import { useState } from "react";
import { Repeat2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import postService from "../services/postService";

export default function RepostButton({
  postId,
  repostCount = 0,
  isReposted = false,
  onRepostChange,
}) {
  const { t } = useTranslation();
  const [count, setCount] = useState(repostCount);
  const [isRepostedState, setIsRepostedState] = useState(isReposted);
  const [loading, setLoading] = useState(false);

  const handleRepost = async (e) => {
    e.stopPropagation();

    if (loading) return;

    setLoading(true);
    try {
      const response = await postService.toggleRepost(postId);
      const data = response?.data || response;

      if (data && data.reposted !== undefined) {
        const newReposted = data.reposted;
        const newCount = data.repostCount || count;

        setIsRepostedState(newReposted);
        setCount(newCount);

        if (onRepostChange) {
          onRepostChange(newReposted, newCount);
        }
      }
    } catch (err) {
      console.error("Repost error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleRepost}
      disabled={loading}
      className={`flex items-center justify-center gap-1.5 px-1 py-1.5 rounded-xl hover:bg-emerald-500/10 transition-colors ${
        isRepostedState
          ? "text-emerald-500"
          : "text-slate-600 dark:text-slate-400 hover:text-emerald-500"
      }`}
      title={isRepostedState ? t("post.unrepost") : t("post.repost")}
    >
      {loading ? (
        <span className="inline-block w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></span>
      ) : (
        <Repeat2 size={20} strokeWidth={1.75} />
      )}
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {count}
      </span>
    </button>
  );
}
