import { useEffect, useState, useMemo, useRef, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { api } from '../api/client'
import Sidebar from '../components/dashboard/Sidebar'
import Header from '../components/dashboard/Header'
import OverviewTab from '../components/dashboard/OverviewTab'
import InboxTriageTab from '../components/dashboard/InboxTriageTab'
import AutoSchedulingTab from '../components/dashboard/AutoSchedulingTab'
import SlackApprovalsTab from '../components/dashboard/SlackApprovalsTab'
import SettingsTab from '../components/dashboard/SettingsTab'
import Toast from '../components/common/Toast'
import GoogleRevolveButton from '../components/common/GoogleRevolveButton'

export default function DashboardPage() {
  const { user, token, refreshUser } = useAuth()
  const [activeTab, setActiveTab] = useState('overview')
  const [history, setHistory] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [triaging, setTriaging] = useState(false)
  const [actionLoading, setActionLoading] = useState(null)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [toast, setToast] = useState(null)
  const [triageProgress, setTriageProgress] = useState(null)
  const triageInFlightRef = useRef(false)
  const autoSyncedUserRef = useRef(null)
  const progressHideTimerRef = useRef(null)

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }, [])

  const scheduleProgressHide = useCallback(() => {
    if (progressHideTimerRef.current) {
      clearTimeout(progressHideTimerRef.current)
    }
    progressHideTimerRef.current = setTimeout(() => {
      setTriageProgress((prev) => (prev && !prev.active ? null : prev))
    }, 10000)
  }, [])

  // Fetch Action History
  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true)
    try {
      const data = await api.getHistory()
      setHistory(data.history || [])
    } catch (err) {
      console.error('Failed to fetch email history:', err)
      showToast('Could not load history from server', 'error')
    } finally {
      setLoadingHistory(false)
    }
  }, [showToast])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    async function initDashboard() {
      try {
        const data = await api.getHistory()
        if (!cancelled) {
          setHistory(data.history || [])
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to fetch email history:', err)
          showToast('Could not load history from server', 'error')
        }
      } finally {
        if (!cancelled) {
          setLoadingHistory(false)
        }
      }

      if (cancelled || !user?.googleConnected || !user?.id) return
      if (autoSyncedUserRef.current === user.id || triageInFlightRef.current) return

      autoSyncedUserRef.current = user.id
      triageInFlightRef.current = true
      setTriaging(true)
      if (progressHideTimerRef.current) clearTimeout(progressHideTimerRef.current)
      try {
        // Auto-sync once in background with live progress stream
        await api.runTriageCycleStream(
          (snapshot) => {
            if (!cancelled) setTriageProgress(snapshot)
          },
          { signal: controller.signal }
        )
        if (!cancelled) {
          await fetchHistory()
          scheduleProgressHide()
        }
      } catch {
        // Background auto-sync is best-effort
      } finally {
        triageInFlightRef.current = false
        if (!cancelled) setTriaging(false)
      }
    }

    initDashboard()

    return () => {
      cancelled = true
      controller.abort()
      if (progressHideTimerRef.current) clearTimeout(progressHideTimerRef.current)
    }
  }, [user?.id, user?.googleConnected, fetchHistory, showToast, scheduleProgressHide])

  // Trigger Triage Cycle
  const handleRunTriage = async () => {
    if (!user?.googleConnected) {
      showToast('Please connect your Google Account first to allow Gmail & Calendar access.', 'warning')
      return
    }
    if (triageInFlightRef.current) {
      showToast('Triage cycle is already running — watch the live status above.', 'info')
      return
    }
    triageInFlightRef.current = true
    setTriaging(true)
    if (progressHideTimerRef.current) clearTimeout(progressHideTimerRef.current)
    setTriageProgress({
      active: true,
      phase: 'connecting',
      message: 'Starting triage cycle...',
      total: 0,
      current: 0,
      processed: 0,
      skipped: 0,
      failed: 0,
      logs: [{ time: new Date().toISOString(), text: 'Starting triage cycle...', type: 'info' }]
    })
    try {
      const data = await api.runTriageCycleStream((snapshot) => {
        setTriageProgress(snapshot)
      })
      const processedCount = data.processed || 0
      const skippedCount = data.skipped || 0
      showToast(`Triage complete! Processed: ${processedCount}, Skipped: ${skippedCount}`, 'success')
      fetchHistory()
      scheduleProgressHide()
    } catch (err) {
      console.error('Run cycle error:', err)
      setTriageProgress((prev) =>
        prev ? { ...prev, active: false, phase: 'error', message: err.message || 'Cycle failed' } : null
      )
      if (err.message?.includes('invalid_grant') || err.message?.includes('expired') || err.message?.includes('revoked')) {
        await refreshUser()
        showToast('Google session expired (invalid_grant). Please click "Connect Gmail" to re-authorize.', 'error')
      } else {
        showToast(err.message || 'Connection error while running triage', 'error')
      }
    } finally {
      triageInFlightRef.current = false
      setTriaging(false)
    }
  }

  // Clear All History
  const handleClearHistory = async () => {
    if (!window.confirm('Are you sure you want to clear all triage history?')) return
    try {
      await api.clearHistory()
      showToast('Triage history cleared successfully', 'info')
      setHistory([])
    } catch (err) {
      showToast(err.message || 'Failed to clear history', 'error')
    }
  }

  // Delete Individual Item
  const handleDeleteItem = async (id) => {
    try {
      await api.deleteAction(id)
      setHistory((prev) => prev.filter((item) => item._id !== id))
      showToast('Item deleted', 'info')
    } catch (err) {
      showToast(err.message || 'Failed to delete item', 'error')
    }
  }

  // Sync & Clean Deleted/Trash Gmail items
  const handleSyncClean = async () => {
    try {
      showToast('Checking Gmail for deleted/trashed items...', 'info')
      const data = await api.syncCleanHistory()
      showToast(data.message || 'Sync clean complete', 'success')
      fetchHistory()
    } catch (err) {
      showToast(err.message || 'Failed to sync & clean', 'error')
    }
  }

  // Approve Action
  const handleApprove = async (id) => {
    setActionLoading(id)
    try {
      await api.approveAction(id)
      showToast('Action approved & meeting scheduled on Google Calendar!', 'success')
      fetchHistory()
    } catch (err) {
      console.error('Approve error:', err)
      showToast(err.message, 'error')
    } finally {
      setActionLoading(null)
    }
  }

  // Reject Action
  const handleReject = async (id) => {
    setActionLoading(id)
    try {
      await api.rejectAction(id)
      showToast('Action rejected', 'info')
      fetchHistory()
    } catch (err) {
      console.error('Reject error:', err)
      showToast(err.message, 'error')
    } finally {
      setActionLoading(null)
    }
  }

  // Connect Google OAuth
  const handleConnectGoogle = () => {
    window.location.href = api.getGoogleAuthUrl(token)
  }

  // Filtered lists
  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter
      const matchesSearch =
        !searchQuery ||
        item.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.from?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.summary?.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesCategory && matchesSearch
    })
  }, [history, categoryFilter, searchQuery])

  const meetings = useMemo(() => {
    return history.filter((item) => item.suggestedAction === 'schedule_meeting' || item.meetingDate || item.meetLink)
  }, [history])

  const pendingApprovals = useMemo(() => {
    return history.filter((item) => item.status === 'pending_approval' || item.requiresApproval)
  }, [history])

  return (
    <div className="flex h-screen bg-[#021215] text-white font-sans overflow-hidden relative">
      {/* Background Ambience */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_40%_20%,#063036_0%,transparent_50%)] pointer-events-none"></div>
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-cyan-500/5 rounded-full blur-3xl pointer-events-none"></div>

      <Toast toast={toast} />

      {/* Sidebar (Desktop + Mobile) */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        historyCount={history.length}
        meetingsCount={meetings.length}
        pendingApprovalsCount={pendingApprovals.length}
      />

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col w-full min-w-0 min-h-0 overflow-x-hidden overflow-y-auto">
        <Header
          activeTab={activeTab}
          triaging={triaging}
          handleRunTriage={handleRunTriage}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
        />

        <section className="flex-1 p-2.5 xs:p-4 sm:p-8 max-w-7xl w-full mx-auto min-w-0 max-w-full box-border">
          {/* Google Test User & Connect Notice Banner */}
          {!user?.googleConnected && (
            <div className="mb-4 sm:mb-6 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-amber-600/5 to-transparent p-3.5 sm:p-5 text-amber-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg shadow-amber-500/5 min-w-0 w-full max-w-full">
              <div className="flex items-start gap-3.5">
                <span className="grid size-10 place-items-center rounded-xl bg-amber-500/20 text-amber-300 text-lg shrink-0 mt-0.5">
                  <i className="fa-solid fa-triangle-exclamation"></i>
                </span>
                <div>
                  <h4 className="font-extrabold text-white text-base">Google Gmail & Calendar Not Connected</h4>
                  <p className="text-xs text-amber-300/80 leading-relaxed mt-1">
                    Your account is in Google Cloud Console Testing mode. Ensure your email (
                    <span className="text-white font-semibold">{user?.email || 'your email'}</span>) is added as a{' '}
                    <span className="underline font-bold">Test User</span> in Google Console, then connect below.
                  </p>
                </div>
              </div>
              <GoogleRevolveButton
                onClick={handleConnectGoogle}
                className="shrink-0 shadow-lg"
                innerClassName="px-4 py-2.5 text-xs font-black"
              >
                Connect Gmail & Calendar
              </GoogleRevolveButton>
            </div>
          )}

          {/* Live Background Triage Activity Panel */}
          {triageProgress && (
            <div className="mb-4 sm:mb-6 rounded-2xl border border-cyan-400/25 bg-gradient-to-r from-[#062b30]/90 via-[#031c20]/95 to-[#021215] p-3.5 sm:p-5 shadow-lg shadow-cyan-950/50">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`grid size-9 place-items-center rounded-xl shrink-0 ${
                      triageProgress.active
                        ? 'bg-cyan-400/20 text-cyan-300'
                        : triageProgress.phase === 'error'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    <i
                      className={`fa-solid ${
                        triageProgress.active
                          ? 'fa-spinner fa-spin'
                          : triageProgress.phase === 'error'
                          ? 'fa-circle-exclamation'
                          : 'fa-circle-check'
                      }`}
                    ></i>
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-black text-white tracking-wide">
                        {triageProgress.active ? 'Background Triage Running' : 'Triage Cycle Status'}
                      </h4>
                      {triageProgress.total > 0 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-cyan-400/15 text-cyan-300 border border-cyan-400/25">
                          {triageProgress.current}/{triageProgress.total} emails
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-slate-400">
                        Processed: <span className="text-emerald-300 font-bold">{triageProgress.processed || 0}</span> · Skipped:{' '}
                        <span className="text-cyan-300 font-bold">{triageProgress.skipped || 0}</span>
                        {triageProgress.failed > 0 && (
                          <>
                            {' '}· Failed: <span className="text-rose-300 font-bold">{triageProgress.failed}</span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-cyan-100/90 mt-1 truncate">{triageProgress.message}</p>
                  </div>
                </div>

                {!triageProgress.active && (
                  <button
                    type="button"
                    onClick={() => setTriageProgress(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
                    aria-label="Dismiss status"
                  >
                    <i className="fa-solid fa-xmark"></i>
                  </button>
                )}
              </div>

              {triageProgress.total > 0 && (
                <div className="mt-3 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round(((triageProgress.current || 0) / triageProgress.total) * 100))}%`
                    }}
                  ></div>
                </div>
              )}

              {Array.isArray(triageProgress.logs) && triageProgress.logs.length > 0 && (
                <div className="mt-3 max-h-28 overflow-y-auto space-y-1 rounded-xl bg-black/25 border border-cyan-200/10 p-2.5 text-[11px] font-mono">
                  {triageProgress.logs.slice(-5).map((entry, idx) => (
                    <div
                      key={`${entry.time}-${idx}`}
                      className={`flex items-start gap-2 ${
                        entry.type === 'error'
                          ? 'text-rose-300'
                          : entry.type === 'warning'
                          ? 'text-amber-300'
                          : entry.type === 'success'
                          ? 'text-emerald-300'
                          : 'text-slate-300'
                      }`}
                    >
                      <span className="text-slate-500 shrink-0">
                        {new Date(entry.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                      <span className="break-words">{entry.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewTab
              user={user}
              history={history}
              meetings={meetings}
              triaging={triaging}
              handleRunTriage={handleRunTriage}
              handleConnectGoogle={handleConnectGoogle}
              handleApprove={handleApprove}
              handleReject={handleReject}
              handleClearHistory={handleClearHistory}
              handleDeleteItem={handleDeleteItem}
              handleSyncClean={handleSyncClean}
              actionLoading={actionLoading}
              loadingHistory={loadingHistory}
              setActiveTab={setActiveTab}
            />
          )}

          {activeTab === 'inbox' && (
            <InboxTriageTab
              filteredHistory={filteredHistory}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              categoryFilter={categoryFilter}
              setCategoryFilter={setCategoryFilter}
              loadingHistory={loadingHistory}
              handleApprove={handleApprove}
              handleReject={handleReject}
              handleClearHistory={handleClearHistory}
              handleDeleteItem={handleDeleteItem}
              handleSyncClean={handleSyncClean}
              actionLoading={actionLoading}
            />
          )}

          {activeTab === 'calendar' && (
            <AutoSchedulingTab
              meetings={meetings}
              handleApprove={handleApprove}
              handleReject={handleReject}
              actionLoading={actionLoading}
            />
          )}

          {activeTab === 'slack' && (
            <SlackApprovalsTab
              user={user}
              pendingApprovals={pendingApprovals}
              handleApprove={handleApprove}
              handleReject={handleReject}
              actionLoading={actionLoading}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              user={user}
              handleConnectGoogle={handleConnectGoogle}
            />
          )}
        </section>
      </main>
    </div>
  )
}
