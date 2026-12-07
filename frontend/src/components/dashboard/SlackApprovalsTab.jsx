export default function SlackApprovalsTab({ user, pendingApprovals, handleApprove, handleReject, actionLoading }) {
  return (
    <div className="flex flex-col gap-4 sm:gap-6 w-full min-w-0 max-w-full">
      <div className="rounded-[24px] border border-cyan-200/10 bg-gradient-to-br from-[#062b30]/50 to-[#031c20]/80 p-4 sm:p-6 shadow-xl w-full min-w-0">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black mb-2 flex items-center gap-2.5">
              <i className="fa-brands fa-slack text-emerald-400"></i>
              Human-in-the-Loop Slack Approvals
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              For sensitive actions or meeting confirmations, the digital twin posts interactive approval cards to Slack. You can also approve or reject directly below.
            </p>
          </div>
          <span
            className={`hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${
              user?.hasSlack ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-slate-700/30 text-slate-400'
            }`}
          >
            <i className="fa-brands fa-slack"></i>
            {user?.hasSlack ? 'Slack Connected' : 'Direct Dashboard Mode'}
          </span>
        </div>
      </div>

      {pendingApprovals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-cyan-200/20 bg-white/2 p-12 text-center">
          <i className="fa-solid fa-circle-check text-4xl text-emerald-500/50 mb-3"></i>
          <h3 className="text-lg font-bold text-white mb-1">Queue is clear</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            No emails or actions currently require human approval.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {pendingApprovals.map((item) => (
            <div
              key={item._id}
              className="rounded-2xl border border-cyan-200/10 bg-[#051f23]/70 p-5 shadow-xl"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-400">
                    <i className="fa-brands fa-slack"></i>
                  </span>
                  <span className="text-xs font-bold text-slate-300">Approval Card #{item._id.slice(-6)}</span>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    item.status === 'pending_approval'
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      : item.status === 'approved'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {item.status ? item.status.replace('_', ' ').toUpperCase() : 'PENDING'}
                </span>
              </div>

              <h4 className="font-bold text-base text-white mb-1">{item.subject}</h4>
              <p className="text-xs text-slate-400 font-mono mb-2">From: {item.from}</p>

              <div className="p-3 rounded-xl bg-black/20 border border-cyan-200/10 mb-4 text-xs text-slate-200">
                <span className="font-bold text-cyan-300">Action:</span> {item.suggestedAction?.replace('_', ' ')}
                <p className="mt-1 text-slate-300">"{item.summary}"</p>
              </div>

              {item.status === 'pending_approval' && (
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleApprove(item._id)}
                    disabled={actionLoading === item._id}
                    className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer shadow-lg transition flex items-center gap-2"
                  >
                    <i className="fa-solid fa-check"></i>
                    {actionLoading === item._id ? 'Processing...' : 'Approve Action'}
                  </button>
                  <button
                    onClick={() => handleReject(item._id)}
                    disabled={actionLoading === item._id}
                    className="px-5 py-2 rounded-xl bg-rose-500/20 border border-rose-500/30 hover:bg-rose-500/30 text-rose-300 font-black text-xs cursor-pointer transition flex items-center gap-2"
                  >
                    <i className="fa-solid fa-xmark"></i>
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
