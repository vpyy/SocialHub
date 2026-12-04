/**
 * Nền gradient + 3 blob mờ cố định phía sau mọi trang (kể cả Login/Register).
 * Dùng chung để glass thấy rõ ở cả chế độ sáng.
 */
export default function BackgroundLayer() {
  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-indigo-200 via-pink-200 to-sky-200 dark:from-slate-950 dark:via-indigo-950 dark:to-purple-950"
    >
      <div className="glass-blob glass-blob-anim w-[520px] h-[520px] -top-36 -left-28 bg-indigo-400/40 dark:bg-indigo-600/25" />
      <div className="glass-blob glass-blob-anim-2 w-[460px] h-[460px] top-1/3 -right-32 bg-pink-400/35 dark:bg-purple-600/25" />
      <div className="glass-blob glass-blob-anim w-[400px] h-[400px] -bottom-28 left-1/4 bg-sky-400/30 dark:bg-sky-700/20" />
      <div className="glass-blob glass-blob-anim-2 w-[300px] h-[300px] top-1/2 left-[55%] bg-violet-400/25 dark:bg-fuchsia-600/15" />
    </div>
  )
}
