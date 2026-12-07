import { useState, useMemo } from 'react'
import EmailDetailModal from '../common/EmailDetailModal'
import GoogleRevolveButton from '../common/GoogleRevolveButton'

export function getCategoryBadge(category) {
  switch (category) {
    case 'important':
      return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">Important</span>
    case 'meeting_request':
      return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">Meeting Request</span>
    case 'newsletter':
      return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">Newsletter</span>
    case 'spam':
      return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-500/15 text-slate-400 border border-slate-500/30">Spam</span>
    default:
      return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Normal</span>
  }
}

export default function OverviewTab({
  user,
  history,
  meetings,
  triaging,
  handleRunTriage,
  handleConnectGoogle,
  handleApprove,
  handleReject,
  handleClearHistory,
  handleDeleteItem,
  handleSyncClean,
  actionLoading,
  loadingHistory,
  setActiveTab
}) {
  const [selectedEmail, setSelectedEmail] = useState(null)

  // Productivity Metrics calculation
  const stats = useMemo(() => {
    const total = history.length
    const important = history.filter(h => h.category === 'important').length
    const meetingCount = meetings.length
    const automated = history.filter(h => h.status === 'auto_completed' || h.status === 'approved').length
    const timeSavedHours = (total * 3.5 / 60).toFixed(1) // Average 3.5 mins saved per triaged email

    return {
      total,
      important,
      meetingCount,
      automated,
      timeSavedHours: total > 0 ? timeSavedHours : '0.0',
      efficiencyRate: total > 0 ? Math.round((automated / total) * 100) : 100
    }
  }, [history, meetings])

  return (
    <div className="overview-panel flex flex-col gap-3.5 sm:gap-6 w-full min-w-0 max-w-full overflow-hidden">
      {/* Email Detail Modal */}
      <EmailDetailModal
        item={selectedEmail}
        onClose={() => setSelectedEmail(null)}
        handleApprove={handleApprove}
        handleReject={handleReject}
        handleDeleteItem={handleDeleteItem}
        actionLoading={actionLoading}
      />

      {/* Hero Banner with Ambient Lighting */}
      <div className="rounded-[20px] border border-cyan-200/15 bg-gradient-to-br from-[#062b30]/70 via-[#031c20]/90 to-[#021215] p-3.5 sm:p-6 md:p-8 shadow-2xl relative overflow-hidden group min-w-0 w-full max-w-full sm:rounded-[28px]">
        <div className="absolute right-0 bottom-0 h-36 w-36 rounded-full bg-gradient-to-br from-emerald-400/10 via-cyan-400/10 to-blue-500/10 blur-3xl pointer-events-none group-hover:scale-125 transition-transform duration-700 sm:h-48 sm:w-48"></div>

        <div className="relative z-10 flex flex-col items-start justify-between gap-4 sm:gap-6 md:flex-row md:items-center w-full min-w-0">
          <div className="w-full space-y-2 md:w-auto min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-bold text-emerald-300 sm:text-xs">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-ping"></span>
              Autonomous Intelligence Online
            </div>
            <h2 className="text-xl xs:text-2xl sm:text-3xl font-black leading-tight tracking-tight text-white break-words">
              Welcome back, {user?.name || 'Workspace User'}!
            </h2>
            <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-slate-300 break-words">
              Your AI digital twin has automated <span className="font-bold text-cyan-300">{stats.total} communications</span>, saving approximately <span className="font-bold text-emerald-300">{stats.timeSavedHours} hours</span> of manual inbox work.
            </p>
          </div>

          <div className="flex w-full min-w-0 items-center gap-3 md:w-auto md:shrink-0">
            <button
              onClick={handleRunTriage}
              disabled={triaging}
              className="w-full rounded-2xl bg-gradient-to-r from-cyan-400 via-emerald-400 to-teal-300 px-4 py-2.5 text-xs font-black text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:opacity-90 active:scale-95 sm:px-5 sm:py-3 md:w-auto flex items-center justify-center gap-2 cursor-pointer"
            >
              <i className={`fa-solid ${triaging ? 'fa-spinner fa-spin' : 'fa-bolt-lightning'}`}></i>
              {triaging ? 'AI Triaging...' : 'Run Triage Cycle'}
            </button>
          </div>
        </div>

        {/* Live Category Distribution Bar */}
        {stats.total > 0 && (
          <div className="mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-cyan-200/10 w-full min-w-0">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2 min-w-0">
              <span className="font-bold text-slate-300 truncate mr-2">Triage Distribution</span>
              <span className="font-mono text-cyan-300 shrink-0">{stats.efficiencyRate}% Autonomous</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-800/80 overflow-hidden flex gap-1 p-0.5">
              <div
                title="Important"
                className="h-full bg-rose-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(5, (history.filter(h => h.category === 'important').length / stats.total) * 100)}%` }}
              ></div>
              <div
                title="Meeting Requests"
                className="h-full bg-blue-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(5, (meetings.length / stats.total) * 100)}%` }}
              ></div>
              <div
                title="Normal / Informational"
                className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(5, (history.filter(h => h.category === 'normal').length / stats.total) * 100)}%` }}
              ></div>
              <div
                title="Newsletters / Spam"
                className="h-full bg-amber-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(5, (history.filter(h => h.category === 'newsletter' || h.category === 'spam').length / stats.total) * 100)}%` }}
              ></div>
            </div>
          </div>
        )}
      </div>

      {/* KPI Metrics with Interactive Hover Effects */}
      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4 w-full min-w-0 max-w-full">
        <div className="group rounded-2xl border border-cyan-200/10 bg-[#051f23]/60 p-3 sm:p-5 shadow-lg transition duration-300 hover:border-cyan-400/30 hover:bg-[#06292e] min-w-0 overflow-hidden">
          <div className="mb-2 sm:mb-3 flex items-center justify-between gap-1 text-slate-400 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-tight sm:tracking-wider truncate">Total Triaged</span>
            <span className="grid size-6 sm:size-8 shrink-0 place-items-center rounded-lg bg-cyan-500/10 text-cyan-400 text-xs sm:text-sm">
              <i className="fa-solid fa-envelope"></i>
            </span>
          </div>
          <div className="text-lg xs:text-xl sm:text-3xl font-black text-white truncate">{stats.total}</div>
          <span className="text-[9.5px] sm:text-[10px] text-slate-500 truncate block">Inbox processed</span>
        </div>

        <div className="group rounded-2xl border border-cyan-200/10 bg-[#051f23]/60 p-3 sm:p-5 shadow-lg transition duration-300 hover:border-rose-400/30 hover:bg-[#06292e] min-w-0 overflow-hidden">
          <div className="mb-2 sm:mb-3 flex items-center justify-between gap-1 text-slate-400 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-tight sm:tracking-wider truncate">Approvals Queue</span>
            <span className="grid size-6 sm:size-8 shrink-0 place-items-center rounded-lg bg-rose-500/10 text-rose-400 text-xs sm:text-sm">
              <i className="fa-solid fa-hourglass-half"></i>
            </span>
          </div>
          <div className="text-lg xs:text-xl sm:text-3xl font-black text-rose-300 truncate">
            {history.filter((h) => h.status === 'pending_approval').length}
          </div>
          <span className="text-[9.5px] sm:text-[10px] text-slate-500 truncate block">Awaiting review</span>
        </div>

        <div className="group rounded-2xl border border-cyan-200/10 bg-[#051f23]/60 p-3 sm:p-5 shadow-lg transition duration-300 hover:border-blue-400/30 hover:bg-[#06292e] min-w-0 overflow-hidden">
          <div className="mb-2 sm:mb-3 flex items-center justify-between gap-1 text-slate-400 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-tight sm:tracking-wider truncate">Time Saved</span>
            <span className="grid size-6 sm:size-8 shrink-0 place-items-center rounded-lg bg-blue-500/10 text-blue-400 text-xs sm:text-sm">
              <i className="fa-solid fa-clock"></i>
            </span>
          </div>
          <div className="text-lg xs:text-xl sm:text-3xl font-black text-blue-300 truncate">{stats.timeSavedHours}h</div>
          <span className="text-[9.5px] sm:text-[10px] text-slate-500 truncate block">Hours automated</span>
        </div>

        <div className="group rounded-2xl border border-cyan-200/10 bg-[#051f23]/60 p-3 sm:p-5 shadow-lg transition duration-300 hover:border-emerald-400/30 hover:bg-[#06292e] min-w-0 overflow-hidden">
          <div className="mb-2 sm:mb-3 flex items-center justify-between gap-1 text-slate-400 min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-tight sm:tracking-wider truncate">Scheduled Meets</span>
            <span className="grid size-6 sm:size-8 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-emerald-400 text-xs sm:text-sm">
              <i className="fa-regular fa-calendar-check"></i>
            </span>
          </div>
          <div className="text-lg xs:text-xl sm:text-3xl font-black text-emerald-300 truncate">{stats.meetingCount}</div>
          <span className="text-[9.5px] sm:text-[10px] text-slate-500 truncate block">Calendar bookings</span>
        </div>
      </div>

      {/* Core Integrations with Revolving Google Animation */}
      <div className="w-full min-w-0 max-w-full">
        <h3 className="text-base sm:text-lg font-black mb-3 sm:mb-4 flex items-center gap-2">
          <i className="fa-solid fa-plug text-cyan-400"></i>
          Active Connectors
        </h3>

        <div className="grid gap-3 sm:gap-5 grid-cols-1 md:grid-cols-3 w-full min-w-0 max-w-full">
          {/* Google Connector with Revolving Google Colors Border */}
          <div className="google-glow-card w-full min-w-0 max-w-full">
            <div className="google-glow-card-inner p-4 sm:p-5 flex flex-col justify-between min-h-[200px] sm:min-h-[220px] w-full min-w-0">
              <div className="w-full min-w-0">
                <div className="flex items-center justify-between mb-3 gap-2">
                  <span className="grid size-10 sm:size-11 place-items-center rounded-xl bg-white/10 text-xl shadow-inner shrink-0">
                    <i className="fa-brands fa-google bg-gradient-to-tr from-[#4285F4] via-[#EA4335] to-[#FBBC05] bg-clip-text text-transparent text-xl sm:text-2xl"></i>
                  </span>
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                      user?.googleConnected
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm shadow-emerald-500/20'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {user?.googleConnected ? '● Connected' : '○ Not Linked'}
                  </span>
                </div>
                <h4 className="font-bold text-base text-white mb-1 truncate">Google Workspace</h4>
                <p className="text-xs text-slate-400 leading-relaxed mb-4 break-words">
                  Gmail inbox scan, auto email reply dispatch, and Google Meet scheduling.
                </p>
              </div>

              <GoogleRevolveButton
                onClick={handleConnectGoogle}
                className="w-full shadow-lg"
                innerClassName="py-2.5 text-xs font-black w-full justify-center"
              >
                {user?.googleConnected ? 'Re-authorize Google' : 'Connect Google Workspace'}
              </GoogleRevolveButton>
            </div>
          </div>

          {/* Gemini AI Engine */}
          <div className="rounded-2xl border border-slate-300/10 bg-[#051f23]/60 p-4 sm:p-5 flex flex-col justify-between shadow-lg min-h-[200px] sm:min-h-[220px] w-full min-w-0 max-w-full">
            <div className="w-full min-w-0">
              <div className="flex items-center justify-between mb-3 gap-2">
                <span className="grid size-10 sm:size-11 place-items-center rounded-xl bg-cyan-500/10 text-cyan-400 text-xl shrink-0">
                  <i className="fa-solid fa-brain"></i>
                </span>
                <span className="text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shrink-0">
                  Gemini Flash 2.0
                </span>
              </div>
              <h4 className="font-bold text-base mb-1 truncate">Gemini AI Engine</h4>
              <p className="text-xs text-slate-400 leading-relaxed mb-4 break-words">
                Understands context, extracts dates in IST, rates confidence & triages emails.
              </p>
            </div>
            <div className="w-full py-2.5 rounded-xl text-xs font-bold bg-white/5 border border-cyan-200/10 text-center text-slate-400">
              Live & Configured
            </div>
          </div>

          {/* Slack Bot */}
          <div className="rounded-2xl border border-slate-300/10 bg-[#051f23]/60 p-4 sm:p-5 flex flex-col justify-between shadow-lg min-h-[200px] sm:min-h-[220px] w-full min-w-0 max-w-full">
            <div className="w-full min-w-0">
              <div className="flex items-center justify-between mb-3 gap-2">
                <span className="grid size-10 sm:size-11 place-items-center rounded-xl bg-emerald-500/10 text-emerald-400 text-xl shrink-0">
                  <i className="fa-brands fa-slack"></i>
                </span>
                <span
                  className={`text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                    user?.hasSlack
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {user?.hasSlack ? 'Slack Connected' : 'Direct Dashboard'}
                </span>
              </div>
              <h4 className="font-bold text-base mb-1 truncate">Slack Approvals</h4>
              <p className="text-xs text-slate-400 leading-relaxed mb-4 break-words">
                Interactive Block Kit notifications sent to your channel for one-tap approvals.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('slack')}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-white/5 border border-cyan-200/20 text-slate-300 hover:bg-white/10 transition cursor-pointer text-center"
            >
              Open Approvals Queue
            </button>
          </div>
        </div>
      </div>

      {/* Recent Triage Stream */}
      <div className="w-full min-w-0 max-w-full">
        <div className="flex items-center justify-between mb-4 gap-2 min-w-0">
          <h3 className="text-base sm:text-lg font-black flex items-center gap-2 truncate min-w-0">
            <i className="fa-solid fa-clock-rotate-left text-cyan-400 shrink-0"></i>
            <span>Live Activity Stream</span>
          </h3>
          <div className="flex items-center gap-3">
            {history.length > 0 && (
              <button
                onClick={handleSyncClean}
                title="Verify and remove deleted/trashed emails from Gmail"
                className="text-xs font-bold text-slate-400 hover:text-cyan-300 transition cursor-pointer flex items-center gap-1.5 bg-white/5 px-2.5 py-1 rounded-lg border border-cyan-200/10"
              >
                <i className="fa-solid fa-broom"></i>
                <span>Clean Stale</span>
              </button>
            )}
            <button
              onClick={() => setActiveTab('inbox')}
              className="text-xs font-bold text-cyan-300 hover:underline cursor-pointer"
            >
              View All ({history.length})
            </button>
          </div>
        </div>

        {loadingHistory ? (
          <div className="py-12 text-center text-slate-500">
            <i className="fa-solid fa-spinner fa-spin text-2xl mb-2 text-cyan-400"></i>
            <p className="text-xs">Loading triage stream...</p>
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-2xl border border-cyan-200/10 bg-[#051f23]/40 p-8 text-center">
            <i className="fa-regular fa-envelope-open text-3xl text-slate-600 mb-3"></i>
            <p className="text-slate-300 font-bold mb-1">No emails triaged yet</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
              Connect your Google Workspace and click "Run Triage Cycle" to allow the digital twin to classify incoming emails.
            </p>
            <button
              onClick={handleRunTriage}
              className="px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer shadow-md"
            >
              Run Triage Cycle
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {history.slice(0, 5).map((item) => (
              <div
                key={item._id}
                onClick={() => setSelectedEmail(item)}
                className="rounded-2xl border border-slate-300/10 bg-[#051f23]/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-cyan-400/40 hover:bg-[#06292e] transition shadow-lg cursor-pointer group"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    {getCategoryBadge(item.category)}
                    <span className="text-[11px] text-slate-500 font-mono">
                      {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {item.suggestedAction && (
                      <span className="text-[10px] uppercase font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded">
                        Action: {item.suggestedAction.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-sm sm:text-base text-white truncate group-hover:text-cyan-300 transition-colors">
                    {item.subject || '(No Subject)'}
                  </h4>
                  <p className="text-xs text-slate-400 truncate mt-0.5">From: {item.from}</p>
                  <p className="text-xs text-emerald-300/90 mt-1 line-clamp-1 italic">
                    AI Summary: "{item.summary || item.snippet}"
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {item.status === 'pending_approval' && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleApprove(item._id)}
                        disabled={actionLoading === item._id}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-check"></i>
                        Approve
                      </button>
                      <button
                        onClick={() => handleReject(item._id)}
                        disabled={actionLoading === item._id}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/30 hover:bg-rose-500/30 text-rose-300 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-xmark"></i>
                        Reject
                      </button>
                    </div>
                  )}
                  {item.status === 'approved' && (
                    <span className="text-xs font-bold text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 px-3 py-1 rounded-xl flex items-center gap-1">
                      <i className="fa-solid fa-circle-check"></i> Approved
                    </span>
                  )}
                  {item.status === 'rejected' && (
                    <span className="text-xs font-bold text-rose-400 bg-rose-400/10 border border-rose-400/20 px-3 py-1 rounded-xl flex items-center gap-1">
                      <i className="fa-solid fa-ban"></i> Rejected
                    </span>
                  )}
                  {item.status === 'auto_completed' && (
                    <span className="text-xs font-bold text-cyan-400 bg-cyan-400/10 border border-cyan-400/20 px-3 py-1 rounded-xl flex items-center gap-1">
                      <i className="fa-solid fa-robot"></i> Auto Handled
                    </span>
                  )}

                  <button
                    onClick={() => handleDeleteItem(item._id)}
                    title="Delete item"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 transition cursor-pointer hover:bg-white/5"
                  >
                    <i className="fa-regular fa-trash-can text-xs"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
