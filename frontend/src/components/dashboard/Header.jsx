import GoogleRevolveButton from '../common/GoogleRevolveButton'

export default function Header({ activeTab, triaging, handleRunTriage, setIsMobileMenuOpen }) {
  return (
    <header className="h-16 sm:h-20 border-b border-cyan-200/10 bg-[#021215]/80 backdrop-blur flex items-center justify-between px-3 sm:px-8 shrink-0 sticky top-0 z-20 w-full min-w-0 max-w-full">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 mr-2">
        <button
          className="lg:hidden p-2 text-slate-400 hover:text-white rounded-xl bg-white/5 cursor-pointer flex items-center justify-center shrink-0"
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Open navigation menu"
        >
          <i className="fa-solid fa-bars text-base sm:text-lg"></i>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-sm xs:text-base sm:text-xl font-black capitalize truncate">{activeTab.replace('-', ' ')} Panel</h1>
          <p className="text-[9.5px] sm:text-xs text-slate-500 truncate hidden xs:block">
            Autonomous Email Triage, Scheduling &amp; Slack Approvals
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Run Triage — full revolving Google border */}
        <GoogleRevolveButton
          onClick={handleRunTriage}
          disabled={triaging}
          speed="fast"
          icon={false}
          innerClassName="px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-extrabold gap-1.5 sm:gap-2"
        >
          <i className={`fa-solid ${triaging ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`}></i>
          <span className="hidden sm:inline">
            {triaging ? 'AI Triaging Inbox...' : 'Run Triage Cycle'}
          </span>
        </GoogleRevolveButton>

        {/* Twin Status Pill */}
        <span className="flex items-center gap-1.5 sm:gap-2 rounded-xl bg-emerald-400/10 px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-bold text-emerald-300 border border-emerald-400/20 shrink-0">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="hidden sm:inline">Active</span>
        </span>
      </div>
    </header>
  )
}
