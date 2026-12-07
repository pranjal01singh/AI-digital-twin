import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import heroImg from '../assets/Hero.png'
import logoImg from '../assets/Logo.jpg'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

const inputClass =
  'mt-2 w-full rounded-2xl border border-cyan-200/15 bg-white/8 px-4 py-3 text-white outline-none transition duration-300 ease-in-out placeholder:text-slate-500 focus:border-cyan-300/70 focus:bg-white/12 focus:ring-4 focus:ring-cyan-300/10'

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { loginWithToken } = useAuth()

  const updateField = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      const data = await api.login(form.email, form.password)
      loginWithToken(data.token, data.user)
      setMessage('Login successful! Redirecting...')
      setTimeout(() => {
        navigate('/dashboard')
      }, 800)
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#031c20] px-5 py-8 text-white sm:px-6">
      <img className="absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-35" src={heroImg} alt="" />
      <div className="absolute inset-0 bg-gradient-to-br from-[#011215]/95 via-[#062b30]/85 to-[#031c20]/95"></div>
      <div className="ambient-grid absolute inset-0 opacity-35"></div>

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl items-center justify-center">
        <section className="grid w-full overflow-hidden rounded-[32px] border border-cyan-200/15 bg-[#031c20]/70 shadow-2xl shadow-cyan-950/50 backdrop-blur-2xl lg:grid-cols-[0.9fr_1.1fr]">
          {/* Left Hero Sidebar */}
          <aside className="hidden border-r border-cyan-200/10 bg-cyan-300/5 p-10 lg:flex lg:flex-col lg:justify-between">
            <Link to="/" className="flex items-center gap-3 font-black">
              <span className="grid size-12 overflow-hidden rounded-2xl ring-1 ring-cyan-200/30">
                <img className="h-full w-full object-cover" src={logoImg} alt="Logo" />
              </span>
              <span className="text-xl bg-gradient-to-r from-white via-slate-100 to-cyan-200 bg-clip-text text-transparent">
                Digital Twin
              </span>
            </Link>

            <div className="my-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3.5 py-1 text-xs font-bold text-cyan-300">
                Autonomous Executive AI
              </span>
              <h2 className="mt-4 text-3xl font-black leading-tight text-white">
                Intelligent email triage & automatic scheduling.
              </h2>
              <p className="mt-4 text-sm text-slate-300 leading-relaxed">
                Connect your Gmail and Google Calendar to empower your twin with human-in-the-loop Slack approvals.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span>Secure OAuth 2.0</span>
              <span>•</span>
              <span>Gemini Flash</span>
              <span>•</span>
              <span>Slack Blocks</span>
            </div>
          </aside>

          {/* Right Form Card */}
          <div className="p-8 sm:p-12">
            <div className="mb-8">
              <h1 className="text-3xl font-black tracking-tight text-white">Welcome back</h1>
              <p className="mt-2 text-sm text-slate-400">Login to manage your AI digital twin workspace.</p>
            </div>

            {error && (
              <div className="mb-6 rounded-2xl border border-rose-500/30 bg-rose-500/15 p-4 text-xs font-semibold text-rose-200 flex items-center gap-3">
                <i className="fa-solid fa-circle-exclamation text-rose-400 text-base"></i>
                <span>{error}</span>
              </div>
            )}

            {message && (
              <div className="mb-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 p-4 text-xs font-semibold text-emerald-200 flex items-center gap-3">
                <i className="fa-solid fa-circle-check text-emerald-400 text-base"></i>
                <span>{message}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300">Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={updateField}
                  required
                  placeholder="name@example.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300">Password</label>
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={updateField}
                  required
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 min-h-12 rounded-2xl bg-gradient-to-r from-[#00f5ff] via-[#4cff8f] to-[#fff45f] font-black text-[#021416] transition duration-300 hover:opacity-90 active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 shadow-lg"
              >
                {loading ? <i className="fa-solid fa-spinner fa-spin"></i> : 'Sign In to Workspace'}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3 text-xs text-slate-500">
              <span className="h-px flex-1 bg-cyan-200/15"></span>
              <span>OR</span>
              <span className="h-px flex-1 bg-cyan-200/15"></span>
            </div>

            <a
              href={api.getGoogleAuthUrl()}
              className="flex min-h-12 w-full items-center justify-center gap-3 rounded-2xl border border-cyan-200/20 bg-white/5 font-bold text-white transition hover:bg-white/10 active:scale-[0.99]"
            >
              <i className="fa-brands fa-google text-red-400 text-lg"></i>
              <span>Continue with Google</span>
            </a>

            <p className="mt-8 text-center text-xs text-slate-400">
              Don't have an account?{' '}
              <Link to="/register" className="font-bold text-cyan-300 hover:underline">
                Create an account
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
