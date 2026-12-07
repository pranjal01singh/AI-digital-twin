import { Link, useNavigate } from 'react-router-dom'
import logoImg from '../../assets/Logo.jpg'
import { useAuth } from '../../context/AuthContext'

export const sidebarItems = [
  { label: 'Overview', icon: 'fa-solid fa-chart-pie', id: 'overview' },
  { label: 'Inbox Triage', icon: 'fa-solid fa-envelope-open-text', id: 'inbox' },
  { label: 'Auto Scheduling', icon: 'fa-regular fa-calendar-check', id: 'calendar' },
  { label: 'Slack Approvals', icon: 'fa-brands fa-slack', id: 'slack' },
  { label: 'Settings', icon: 'fa-solid fa-sliders', id: 'settings' },
]

export default function Sidebar({
  activeTab,
  setActiveTab,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  historyCount = 0,
  meetingsCount = 0,
  pendingApprovalsCount = 0
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const renderContent = () => (
    <div className="flex h-full flex-col justify-between overflow-y-auto overscroll-contain pr-1">
      <div>
        <div className="flex items-center justify-between mb-8">
          <Link to="/" className="flex items-center gap-3 font-black text-xl">
            <span className="grid size-10 overflow-hidden rounded-xl bg-cyan-300/20 ring-1 ring-cyan-200/30">
              <span className="grid place-items-center text-emerald-300 font-bold text-lg">
                <img className="h-full w-full object-cover" src={logoImg} alt="Logo" />
              </span>
            </span>
            <span className="bg-gradient-to-r from-white via-slate-100 to-cyan-200 bg-clip-text text-transparent">
              Digital Twin
            </span>
          </Link>
          <button
            className="lg:hidden p-2 text-slate-400 hover:text-white rounded-xl bg-white/5 cursor-pointer"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>

        <nav className="flex flex-col gap-2">
          {sidebarItems.map((item) => {
            const isActive = activeTab === item.id
            const badgeCount =
              item.id === 'inbox'
                ? historyCount
                : item.id === 'calendar'
                ? meetingsCount
                : item.id === 'slack'
                ? pendingApprovalsCount
                : null

            return (
              <button
                key={item.id}
                className={`flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition duration-300 ease-in-out text-left cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600/30 to-emerald-400/25 border-l-4 border-emerald-400 text-white shadow-lg shadow-emerald-500/10'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
                onClick={() => {
                  setActiveTab(item.id)
                  setIsMobileMenuOpen(false)
                }}
              >
                <div className="flex items-center gap-3.5">
                  <i className={`${item.icon} text-lg ${isActive ? 'text-emerald-300' : 'text-slate-400'}`}></i>
                  <span>{item.label}</span>
                </div>
                {badgeCount !== null && badgeCount > 0 && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      item.id === 'slack' && pendingApprovalsCount > 0
                        ? 'bg-rose-500/30 text-rose-300 border border-rose-500/40'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>

      <div className="pt-6 border-t border-cyan-200/10 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 rounded-full bg-gradient-to-tr from-blue-600 to-emerald-400 font-black text-white place-items-center uppercase shrink-0">
            {(user?.name || 'User').slice(0, 2)}
          </span>
          <div className="overflow-hidden">
            <p className="font-bold text-sm truncate">{user?.name || 'User'}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          className="w-full min-h-11 rounded-xl bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/25 text-rose-300 font-bold transition duration-300 ease-in-out cursor-pointer flex items-center justify-center gap-2"
          onClick={handleLogout}
        >
          <i className="fa-solid fa-arrow-right-from-bracket"></i>
          Log out
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#021215]/80 backdrop-blur-sm lg:hidden transition-opacity duration-300"
          onClick={() => setIsMobileMenuOpen(false)}
        ></div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex relative z-10 w-72 border-r border-cyan-200/10 bg-[#031c20]/60 backdrop-blur-xl flex-col p-6 shrink-0 sticky top-0 h-screen min-h-0">
        {renderContent()}
      </aside>

      {/* Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-cyan-200/10 bg-[#031c20]/95 backdrop-blur-2xl p-6 transition-transform duration-300 ease-in-out lg:hidden overflow-y-auto h-screen ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderContent()}
      </aside>
    </>
  )
}
