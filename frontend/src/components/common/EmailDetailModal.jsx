import { getCategoryBadge } from '../dashboard/OverviewTab'

export default function EmailDetailModal({ item, onClose, handleApprove, handleReject, handleDeleteItem, actionLoading }) {
  if (!item) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-300">
      <div
        className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-cyan-300/25 bg-gradient-to-br from-[#062b30] via-[#031c20] to-[#021215] p-6 sm:p-8 shadow-2xl shadow-cyan-950/80 text-white animate-float"
        style={{ animationDuration: '6s' }}
      >
        {/* Background glow */}
        <div className="absolute top-0 right-0 size-48 rounded-full bg-gradient-to-br from-blue-500/10 via-cyan-500/10 to-emerald-500/10 blur-3xl pointer-events-none"></div>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-cyan-200/10">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-blue-600/30 to-emerald-400/20 border border-cyan-300/30 text-cyan-300 text-lg">
              <i className="fa-solid fa-envelope-open-text"></i>
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {getCategoryBadge(item.category)}
                {item.suggestedAction && (
                  <span className="text-[11px] font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 rounded-full">
                    Action: {item.suggestedAction.replace('_', ' ')}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Received on {new Date(item.createdAt).toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>

        {/* Email Content Body */}
        <div className="py-5 space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white leading-snug">{item.subject || '(No Subject)'}</h2>
            <p className="text-xs text-slate-400 font-mono mt-1">From: <span className="text-cyan-200">{item.from}</span></p>
          </div>

          {/* Gemini AI Deep Breakdown Card */}
          <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-400/30 shadow-inner">
            <div className="flex items-center justify-between gap-2 mb-2 text-xs font-bold text-cyan-300">
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-wand-magic-sparkles text-emerald-400"></i>
                Gemini AI Triage Intelligence
              </span>
              {typeof item.confidence === 'number' && (
                <span className="text-emerald-300 bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 rounded-lg text-[10px]">
                  {Math.round(item.confidence * 100)}% Confidence
                </span>
              )}
            </div>
            <p className="text-sm text-slate-200 leading-relaxed font-sans">
              "{item.summary || 'Summary unavailable'}"
            </p>
          </div>

          {/* Meeting Scheduling Details if applicable */}
          {(item.meetingDate || item.suggestedAction === 'schedule_meeting' || item.meetLink) && (
            <div className="p-4 rounded-2xl bg-blue-950/30 border border-blue-400/30 flex flex-col gap-2 text-xs">
              <span className="font-bold text-blue-300 flex items-center gap-2">
                <i className="fa-regular fa-calendar-check"></i>
                Detected Meeting Parameters
              </span>
              <div className="grid grid-cols-2 gap-2 text-slate-300 mt-1">
                <div>Date: <span className="font-semibold text-white">{item.meetingDate || 'Calculated (Tomorrow)'}</span></div>
                <div>Time: <span className="font-semibold text-white">{item.meetingTime || '15:00'} IST</span></div>
                <div>Duration: <span className="font-semibold text-white">{item.meetingDurationMinutes || 30} mins</span></div>
                <div>Format: <span className="font-semibold text-emerald-300">Google Meet Video</span></div>
              </div>

              {item.meetLink && (
                <a
                  href={item.meetLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 py-2 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-slate-950 font-black text-xs text-center flex items-center justify-center gap-2 shadow-lg"
                >
                  <i className="fa-solid fa-video"></i>
                  Join Scheduled Google Meet
                </a>
              )}
            </div>
          )}

          {/* Excerpt */}
          {item.snippet && (
            <div className="p-3.5 rounded-xl bg-white/5 border border-cyan-200/10">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Email Excerpt</span>
              <p className="text-xs text-slate-300 leading-relaxed italic">
                "{item.snippet}"
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-cyan-200/10 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => {
              handleDeleteItem(item._id)
              onClose()
            }}
            className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-rose-500/20"
          >
            <i className="fa-regular fa-trash-can"></i>
            Delete Record
          </button>

          <div className="flex items-center gap-2">
            {item.status === 'pending_approval' && (
              <>
                <button
                  onClick={() => {
                    handleApprove(item._id)
                    onClose()
                  }}
                  disabled={actionLoading === item._id}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
                >
                  <i className="fa-solid fa-check"></i>
                  Approve & Schedule
                </button>
                <button
                  onClick={() => {
                    handleReject(item._id)
                    onClose()
                  }}
                  disabled={actionLoading === item._id}
                  className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-black transition cursor-pointer flex items-center gap-1.5 border border-rose-500/30"
                >
                  <i className="fa-solid fa-xmark"></i>
                  Reject
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
