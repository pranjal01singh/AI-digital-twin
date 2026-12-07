import GoogleRevolveButton from '../common/GoogleRevolveButton'

export default function AutoSchedulingTab({ meetings, handleApprove, handleReject, actionLoading }) {
  return (
    <div className="flex flex-col gap-4 sm:gap-6 w-full min-w-0 max-w-full">
      <div className="rounded-[24px] border border-cyan-200/10 bg-gradient-to-br from-[#062b30]/50 to-[#031c20]/80 p-4 sm:p-6 shadow-xl w-full min-w-0">
        <h2 className="text-xl sm:text-2xl font-black mb-2 flex items-center gap-2.5">
          <i className="fa-regular fa-calendar-check text-blue-400"></i>
          Auto-Scheduled Calendar Events
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
          When meeting requests are received, the twin identifies proposed dates/times in IST, creates Google Calendar events, invites attendees, and generates Google Meet video links.
        </p>
      </div>

      {meetings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-cyan-200/20 bg-white/2 p-12 text-center">
          <i className="fa-regular fa-calendar-xmark text-4xl text-slate-600 mb-3"></i>
          <h3 className="text-lg font-bold text-white mb-1">No meeting requests found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            When someone sends an email asking for a meeting, call, or discussion, it will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {meetings.map((item) => (
            <div
              key={item._id}
              className="rounded-2xl border border-cyan-200/10 bg-[#051f23]/70 p-5 shadow-xl flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                      item.status === 'approved' || item.status === 'auto_completed'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : item.status === 'pending_approval'
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {item.status ? item.status.replace('_', ' ').toUpperCase() : 'SCHEDULED'}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    {item.meetingDurationMinutes || 30} mins
                  </span>
                </div>

                <h4 className="font-bold text-base text-white mb-1">{item.subject}</h4>
                <p className="text-xs text-slate-400 mb-3 font-mono">Attendee: {item.from}</p>

                <div className="p-3 rounded-xl bg-white/5 border border-cyan-200/10 mb-4 flex flex-col gap-1 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <i className="fa-regular fa-calendar text-cyan-400"></i>
                    <span className="font-semibold">Date:</span>
                    <span>{item.meetingDate || 'Auto-calculated (Tomorrow)'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-300">
                    <i className="fa-regular fa-clock text-cyan-400"></i>
                    <span className="font-semibold">Time:</span>
                    <span>{item.meetingTime || '15:00'} IST</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-cyan-200/10 flex items-center justify-between gap-2">
                {item.meetLink ? (
                  <GoogleRevolveButton
                    href={item.meetLink}
                    className="flex-1 shadow-lg"
                    innerClassName="py-2 px-3 text-xs font-black"
                  >
                    Join Google Meet
                    <i className="fa-solid fa-video text-emerald-400 ml-1"></i>
                  </GoogleRevolveButton>
                ) : item.status === 'pending_approval' ? (
                  <div className="flex gap-2 w-full">
                    <button
                      onClick={() => handleApprove(item._id)}
                      disabled={actionLoading === item._id}
                      className="flex-1 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-bold text-xs hover:bg-emerald-500/30 transition cursor-pointer"
                    >
                      Approve & Book
                    </button>
                    <button
                      onClick={() => handleReject(item._id)}
                      disabled={actionLoading === item._id}
                      className="flex-1 py-2 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 font-bold text-xs hover:bg-rose-500/30 transition cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500 italic">Calendar event synced</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
