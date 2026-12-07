export default function Toast({ toast }) {
  if (!toast) return null

  return (
    <div
      className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl backdrop-blur-xl border transition-all duration-300 ${
        toast.type === 'success'
          ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
          : toast.type === 'error'
          ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
          : toast.type === 'warning'
          ? 'bg-amber-950/90 border-amber-500/40 text-amber-200'
          : 'bg-slate-900/90 border-cyan-500/40 text-cyan-200'
      }`}
    >
      <i
        className={`fa-solid ${
          toast.type === 'success'
            ? 'fa-circle-check text-emerald-400'
            : toast.type === 'error'
            ? 'fa-circle-exclamation text-rose-400'
            : toast.type === 'warning'
            ? 'fa-triangle-exclamation text-amber-400'
            : 'fa-circle-info text-cyan-400'
        }`}
      ></i>
      <span className="text-sm font-semibold">{toast.message}</span>
    </div>
  )
}
