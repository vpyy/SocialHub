/**
 * Nền gradient + 3 blob mờ cố định phía sau mọi trang (kể cả Login/Register).
 * Dùng chung để glass thấy rõ ở cả chế độ sáng.
 */
export default function BackgroundLayer() {
  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-emerald-50/80 via-zinc-50 to-teal-50/60 dark:from-zinc-950 dark:via-emerald-950/30 dark:to-zinc-950"
    >
      <div className="glass-blob glass-blob-anim w-[520px] h-[520px] -top-36 -left-28 bg-emerald-500/15 dark:bg-emerald-500/10" />
      <div className="glass-blob glass-blob-anim-2 w-[460px] h-[460px] top-1/3 -right-32 bg-teal-500/15 dark:bg-teal-500/10" />
    </div>
  )
}
