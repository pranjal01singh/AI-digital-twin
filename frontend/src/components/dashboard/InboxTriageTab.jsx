import { getCategoryBadge } from './OverviewTab'

export default function InboxTriageTab({
  filteredHistory,
  searchQuery,
  setSearchQuery,
  categoryFilter,
  setCategoryFilter,
  loadingHistory,
  handleApprove,
  handleReject,
  handleClearHistory,
  handleDeleteItem,
  handleSyncClean,
  actionLoading
}) {
  return (
    <div className="flex flex-col gap-4 sm:gap-6 w-full min-w-0 max-w-full">
      {/* Top Filter & Actions Bar */}
      <div className="rounded-2xl border border-cyan-200/10 bg-[#051f23]/60 p-3.5 sm:p-5 flex flex-col gap-4 shadow-lg w-full min-w-0">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by subject, sender, or summary..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/5 border border-cyan-200/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <button
              onClick={handleSyncClean}
              title="Verify emails against Gmail and remove deleted/trashed items"
              className="px-3.5 py-2 rounded-xl bg-white/5 border border-cyan-200/20 text-cyan-300 hover:bg-white/10 text-xs font-bold transition flex items-center gap-2 cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-broom"></i>
              <span className="hidden sm:inline">Clean Deleted / Stale</span>
            </button>
            <button
              onClick={handleClearHistory}
              title="Clear all stored triage history"
              className="px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 hover:bg-rose-500/20 text-xs font-bold transition flex items-center gap-2 cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-trash"></i>
              <span className="hidden sm:inline">Clear History</span>
            </button>
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-cyan-200/10">
          {['all', 'important', 'meeting_request', 'normal', 'newsletter', 'spam'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition capitalize cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-cyan-400 text-slate-950 font-extrabold shadow'
                  : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {cat.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Triage List */}
      {loadingHistory ? (
        <div className="py-16 text-center text-slate-500">
          <i className="fa-solid fa-spinner fa-spin text-3xl mb-3 text-cyan-400"></i>
          <p className="text-sm">Loading emails...</p>
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-cyan-200/20 bg-white/2 p-12 text-center">
          <i className="fa-solid fa-inbox text-4xl text-slate-600 mb-3"></i>
          <h3 className="text-lg font-bold text-white mb-1">No emails in inbox triage</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Click "Run Triage Cycle" from top to ingest recent unread emails from your Gmail inbox.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredHistory.map((item) => (
            <div
              key={item._id}
              className="rounded-2xl border border-cyan-200/10 bg-gradient-to-br from-[#051f23]/80 to-[#031c20]/90 p-5 shadow-xl hover:border-cyan-400/40 transition relative group"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-cyan-200/10">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    {getCategoryBadge(item.category)}
                    {item.suggestedAction && (
                      <span className="text-[11px] font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 rounded-full">
                        Action: {item.suggestedAction.replace('_', ' ')}
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      {new Date(item.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-black text-white">{item.subject || '(No Subject)'}</h3>
                  <p className="text-xs text-slate-400 mt-1 font-mono">From: {item.from}</p>
                </div>

                {/* AI Confidence & Delete Button */}
                <div className="flex items-center gap-3 shrink-0">
                  {typeof item.confidence === 'number' && (
                    <div className="bg-white/5 px-3 py-2 rounded-xl border border-cyan-200/10 text-right">
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">AI Confidence</span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <div className="w-14 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 rounded-full"
                            style={{ width: `${Math.round((item.confidence || 0) * 100)}%` }}
                          ></div>
                        </div>
                        <span className="text-xs font-black text-emerald-300">
                          {Math.round((item.confidence || 0) * 100)}%
                        </span>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => handleDeleteItem(item._id)}
                    title="Delete this triage record"
                    className="p-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 transition cursor-pointer border border-transparent hover:border-rose-500/30"
                  >
                    <i className="fa-regular fa-trash-can text-sm"></i>
                  </button>
                </div>
              </div>

              {/* AI Reasoning Summary Callout */}
              <div className="mt-4 p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-400/20">
                <div className="flex items-center gap-2 text-cyan-300 text-xs font-bold mb-1">
                  <i className="fa-solid fa-wand-magic-sparkles"></i>
                  Gemini Intelligence Summary
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {item.summary || 'Summary unavailable'}
                </p>
              </div>

              {/* Snippet Preview */}
              {item.snippet && (
                <p className="mt-3 text-xs text-slate-400 italic line-clamp-2">
                  Original excerpt: "{item.snippet}"
                </p>
              )}

              {/* Action Bar */}
              <div className="mt-4 pt-3 border-t border-cyan-200/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Status:</span>
                  <span
                    className={`text-xs font-bold ${
                      item.status === 'approved'
                        ? 'text-emerald-400'
                        : item.status === 'rejected'
                        ? 'text-rose-400'
                        : item.status === 'pending_approval'
                        ? 'text-amber-400'
                        : 'text-cyan-300'
                    }`}
                  >
                    {item.status ? item.status.replace('_', ' ').toUpperCase() : 'AUTO COMPLETED'}
                  </span>
                </div>

                {item.status === 'pending_approval' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleApprove(item._id)}
                      disabled={actionLoading === item._id}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-check"></i>
                      Approve
                    </button>
                    <button
                      onClick={() => handleReject(item._id)}
                      disabled={actionLoading === item._id}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/30 hover:bg-rose-500/30 text-rose-300 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-xmark"></i>
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
