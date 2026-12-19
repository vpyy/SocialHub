/**
 * Format a post timestamp safely into a relative Vietnamese date string.
 * If an already-formatted display label is passed (e.g. "Vừa xong", "5 phút trước"),
 * returns it without re-parsing so double-formatting never yields "Invalid Date".
 */
export function formatPostTimestamp(timestamp) {
  if (!timestamp || timestamp === "Invalid Date") return "Vừa xong";

  if (typeof timestamp === "string") {
    const trimmed = timestamp.trim();
    if (!trimmed || trimmed === "Invalid Date") return "Vừa xong";

    // Only parse ISO-like strings or numeric timestamps; keep pre-formatted labels intact
    const looksLikeIsoOrNumeric =
      /^\d{4}-\d{2}-\d{2}/.test(trimmed) ||
      /^\d+$/.test(trimmed) ||
      /GMT|UTC/.test(trimmed);
    if (!looksLikeIsoOrNumeric) {
      return trimmed;
    }
  }

  const postTime = new Date(timestamp);
  if (isNaN(postTime.getTime())) {
    return "Vừa xong";
  }

  const diffMs = Date.now() - postTime.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "Vừa xong";
  if (diffMins < 60) return `${diffMins} phút trước`;
  if (diffHours < 24) return `${diffHours} giờ trước`;
  if (diffDays < 7) return `${diffDays} ngày trước`;
  return postTime.toLocaleDateString("vi-VN");
}
