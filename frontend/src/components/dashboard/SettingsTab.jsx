import GoogleRevolveButton from '../common/GoogleRevolveButton'

export default function SettingsTab({ user, handleConnectGoogle }) {
  return (
    <div className="flex flex-col gap-4 sm:gap-6 max-w-4xl w-full min-w-0">
      <div className="rounded-[28px] border border-cyan-200/10 bg-gradient-to-br from-[#062b30]/60 via-[#031c20]/80 to-[#021215] p-4 sm:p-8 shadow-xl w-full min-w-0">
        <h2 className="text-xl sm:text-2xl font-black mb-1 text-white">Account & Integrations Settings</h2>
        <p className="text-xs sm:text-sm text-slate-400">Configure your connection to Google Cloud Workspace and Slack.</p>
      </div>

      {/* User Info Card */}
      <div className="rounded-2xl border border-cyan-200/10 bg-[#051f23]/60 p-6 shadow-lg">
        <h3 className="font-bold text-base mb-4 text-white">Your Profile</h3>
        <div className="grid gap-4 sm:grid-cols-2 text-xs">
          <div>
            <label className="text-slate-400 font-bold block mb-1">Display Name</label>
            <div className="p-3.5 rounded-xl bg-white/5 border border-cyan-200/10 text-white font-medium">
              {user?.name || 'User'}
            </div>
          </div>
          <div>
            <label className="text-slate-400 font-bold block mb-1">Email Address</label>
            <div className="p-3.5 rounded-xl bg-white/5 border border-cyan-200/10 text-white font-medium">
              {user?.email || 'N/A'}
            </div>
          </div>
        </div>
      </div>

      {/* Google Integration & Testing Instructions with Revolving Google Glow Card */}
      <div className="google-glow-card">
        <div className="google-glow-card-inner p-6 sm:p-7">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-white/10 text-2xl shadow-inner">
                <i className="fa-brands fa-google bg-gradient-to-tr from-[#4285F4] via-[#EA4335] to-[#FBBC05] bg-clip-text text-transparent"></i>
              </span>
              <div>
                <h3 className="font-bold text-base text-white">Google Cloud Console & OAuth 2.0</h3>
                <p className="text-xs text-slate-400">Gmail scan, reply send & Google Calendar Meet scheduling</p>
              </div>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                user?.googleConnected
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}
            >
              {user?.googleConnected ? '● Connected' : '○ Not Linked'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-black/30 border border-cyan-200/10 text-xs text-slate-300 leading-relaxed mb-5">
            <p className="font-bold text-cyan-300 mb-2 flex items-center gap-2">
              <i className="fa-solid fa-circle-info"></i> Google Cloud Console Testing Instructions:
            </p>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
              <li>Open your project in <b>Google Cloud Console</b>.</li>
              <li>Navigate to <b>APIs & Services</b> &gt; <b>OAuth Consent Screen</b>.</li>
              <li>
                In the <b>Test Users</b> section, click <b>+ Add Users</b> and add:{' '}
                <code className="text-cyan-200 bg-white/10 px-2 py-0.5 rounded font-mono font-bold">
                  {user?.email || 'your-email@gmail.com'}
                </code>
              </li>
              <li>Under <b>Credentials &gt; OAuth 2.0 Client IDs</b>, ensure Authorized redirect URI contains: <code className="text-cyan-200 bg-white/10 px-2 py-0.5 rounded font-mono">http://localhost:5000/auth/google/callback</code></li>
              <li>Click the <b>Connect Google Account</b> button below and approve all permissions.</li>
            </ol>
          </div>

          <GoogleRevolveButton
            onClick={handleConnectGoogle}
            className="shadow-xl"
            innerClassName="px-6 py-3 text-xs font-black"
          >
            {user?.googleConnected ? 'Re-authorize Google Workspace' : 'Connect Google Workspace Now'}
          </GoogleRevolveButton>
        </div>
      </div>
    </div>
  )
}
