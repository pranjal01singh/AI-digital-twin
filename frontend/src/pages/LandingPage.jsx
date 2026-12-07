import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import heroImg from '../assets/Hero.png'
import logoImg from '../assets/Logo.jpg'
import { useAuth } from '../context/AuthContext'
import { api } from '../api/client'
import GoogleRevolveButton from '../components/common/GoogleRevolveButton'

const navItems = [
  { label: 'Home', href: '#home', id: 'home' },
  { label: 'Features', href: '#features', id: 'features' },
  { label: 'Interactive Demo', href: '#demo', id: 'demo' },
  { label: 'How it works', href: '#working', id: 'working' },
  { label: 'Pricing', href: '#pricing', id: 'pricing' },
]

const features = [
  {
    title: 'Smart Gemini Triage',
    text: 'Classifies and summarizes every unread email in real-time before it disrupts your focus.',
    icon: 'fa-solid fa-wand-magic-sparkles',
    color: 'from-blue-500/20 to-cyan-500/20 text-cyan-300'
  },
  {
    title: 'Google Calendar & Meet',
    text: 'Detects meeting dates/times in IST, automatically schedules events and generates Google Meet video links.',
    icon: 'fa-solid fa-video',
    color: 'from-blue-600/20 to-indigo-500/20 text-blue-300'
  },
  {
    title: 'Slack Human Approvals',
    text: 'Sensitive tasks wait for your one-tap interactive approval card in your team Slack channel.',
    icon: 'fa-brands fa-slack',
    color: 'from-emerald-500/20 to-teal-500/20 text-emerald-300'
  },
  {
    title: 'Stale Data Auto-Clean',
    text: 'Automatically synchronizes with your Gmail inbox to eliminate deleted or trashed messages.',
    icon: 'fa-solid fa-broom',
    color: 'from-amber-500/20 to-rose-500/20 text-amber-300'
  },
]

const demoPresets = [
  {
    id: 'meeting',
    title: 'Investor Strategy Meeting',
    from: 'sarah.ventures@capital.io',
    subject: 'Quarterly Review & Next Steps (Tomorrow at 4 PM IST)',
    snippet: 'Hi Pranjal, loved the progress update. Can we jump on a 30-min Google Meet tomorrow at 4:00 PM IST to finalize terms?',
    category: 'meeting_request',
    summary: 'Investor requesting a 30-min strategy meeting tomorrow at 4 PM IST to discuss terms.',
    confidence: 0.98,
    action: 'schedule_meeting',
    meetLink: 'https://meet.google.com/abc-wxyz-twm'
  },
  {
    id: 'important',
    title: 'Urgent Client Contract',
    from: 'legal@enterprise-corp.com',
    subject: 'URGENT: Contract Signature Required by EOD',
    snippet: 'Please find attached the signed Master Services Agreement. We need your countersignature today before 6 PM.',
    category: 'important',
    summary: 'Urgent contract requiring signature before EOD today.',
    confidence: 0.95,
    action: 'notify_user'
  },
  {
    id: 'newsletter',
    title: 'Weekly Tech Digest',
    from: 'newsletter@techcrunch.com',
    subject: 'This Week in AI: Multi-modal models and agents',
    snippet: 'Top stories this week: Open source AI breakthroughs, new benchmark releases, and startup funding updates.',
    category: 'newsletter',
    summary: 'Weekly tech news summary covering AI model releases.',
    confidence: 0.99,
    action: 'ignore'
  }
]

export default function LandingPage() {
  const [isOpen, setIsOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('home')
  const [isScrolled, setIsScrolled] = useState(false)
  const [visibleSections, setVisibleSections] = useState({ home: true })
  const [activeDemo, setActiveDemo] = useState(demoPresets[0])
  const { user, token, logout } = useAuth()

  useEffect(() => {
    const handleScroll = () => {
      // Dynamic navbar background opacity and blur
      setIsScrolled(window.scrollY > 30)

      const scrollPosition = window.scrollY + 180
      const sectionElements = navItems
        .map((item) => document.getElementById(item.id))
        .filter(Boolean)

      sectionElements.forEach((section) => {
        const top = section.offsetTop
        const height = section.offsetHeight
        const id = section.id

        if (scrollPosition >= top && scrollPosition < top + height) {
          setActiveSection(id)
        }
      })
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisibleSections((prev) => ({
              ...prev,
              [entry.target.id]: true,
            }))
          }
        })
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -40px 0px',
      }
    )

    const sectionIds = ['home', 'features', 'demo', 'working', 'pricing']
    sectionIds.forEach((id) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })

    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', handleScroll)
      observer.disconnect()
    }
  }, [])

  const revealClass = (sectionId) =>
    visibleSections[sectionId]
      ? 'opacity-100 translate-y-0'
      : 'opacity-0 translate-y-8 pointer-events-none'

  return (
    <main className="min-h-screen bg-[#021215] font-sans text-slate-100 antialiased selection:bg-cyan-300 selection:text-[#021215]">
      {/* Dynamic Smooth Scrolling Navbar */}
      <header
        className={`sticky top-0 z-50 transition-all duration-500 ease-in-out ${
          isScrolled
            ? 'border-b border-cyan-300/20 bg-[#021215]/90 backdrop-blur-xl shadow-2xl shadow-black/60 py-2'
            : 'border-b border-transparent bg-transparent py-4'
        }`}
      >
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-6">
          <Link className="flex items-center gap-3 font-black text-xl group" to="/">
            <span className="grid size-10 overflow-hidden rounded-2xl bg-cyan-300/20 ring-1 ring-cyan-200/30 group-hover:scale-105 transition-transform">
              <img className="h-full w-full object-cover" src={logoImg} alt="Logo" />
            </span>
            <span className="bg-gradient-to-r from-white via-slate-100 to-cyan-200 bg-clip-text text-transparent">
              Digital Twin
            </span>
          </Link>

          <div className="hidden items-center gap-8 md:flex">
            {navItems.map((item) => (
              <a
                className={`text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
                  activeSection === item.id
                    ? 'text-cyan-300 drop-shadow-[0_0_8px_rgba(0,245,255,0.6)]'
                    : 'text-slate-400 hover:text-white'
                }`}
                href={item.href}
                key={item.label}
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {token ? (
              <>
                <GoogleRevolveButton
                  href="/dashboard"
                  speed="fast"
                  innerClassName="px-4 py-2 text-xs font-black"
                >
                  <i className="fa-solid fa-gauge"></i> Open Dashboard
                </GoogleRevolveButton>
                <button
                  className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3.5 py-2 text-xs font-bold text-rose-300 transition duration-300 hover:bg-rose-400/20 cursor-pointer"
                  onClick={logout}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  className="rounded-xl border border-cyan-200/20 px-4 py-2 text-xs font-bold text-slate-200 transition duration-300 ease-in-out hover:border-cyan-200 hover:text-white"
                  to="/login"
                >
                  Sign In
                </Link>
                <GoogleRevolveButton
                  href={api.getGoogleAuthUrl()}
                  speed="fast"
                  innerClassName="px-4 py-2 text-xs font-black"
                >
                  Try with Google
                </GoogleRevolveButton>
              </>
            )}
          </div>

          <button
            aria-label="Toggle navigation menu"
            className="grid size-10 place-items-center rounded-2xl border border-cyan-200/20 text-slate-200 md:hidden"
            onClick={() => setIsOpen(!isOpen)}
            type="button"
          >
            <i className={`fa-solid ${isOpen ? 'fa-xmark' : 'fa-bars'}`}></i>
          </button>
        </nav>

        {isOpen && (
          <div className="border-t border-cyan-200/10 bg-[#021215]/95 backdrop-blur-2xl px-5 py-6 md:hidden">
            <div className="flex flex-col gap-4">
              {navItems.map((item) => (
                <a
                  className="text-sm font-semibold text-slate-300"
                  href={item.href}
                  key={item.label}
                  onClick={() => setIsOpen(false)}
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 flex flex-col gap-3">
                {token ? (
                  <GoogleRevolveButton
                    href="/dashboard"
                    speed="fast"
                    className="w-full"
                    innerClassName="py-2.5 text-xs font-black justify-center"
                    onClick={() => setIsOpen(false)}
                  >
                    Open Dashboard
                  </GoogleRevolveButton>
                ) : (
                  <>
                    <Link
                      className="rounded-xl border border-cyan-200/20 py-2.5 text-center text-xs font-bold text-slate-200"
                      to="/login"
                      onClick={() => setIsOpen(false)}
                    >
                      Login
                    </Link>
                    <GoogleRevolveButton
                      href={api.getGoogleAuthUrl()}
                      speed="fast"
                      className="w-full"
                      innerClassName="py-2.5 text-xs font-black justify-center"
                    >
                      Continue with Google
                    </GoogleRevolveButton>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="relative min-h-[calc(100vh-5rem)] overflow-hidden px-5 pb-20 pt-12 sm:px-6 lg:pb-28 lg:pt-20">
        <img className="absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-25" src={heroImg} alt="" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#021215]/50 via-[#021215]/85 to-[#021215]"></div>
        <div className="ambient-grid absolute inset-0 opacity-40"></div>

        <div className="relative mx-auto max-w-6xl">
          <div className={`mx-auto max-w-3xl text-center transition-all duration-700 ease-in-out ${revealClass('home')}`}>
            {/* Google Ecosystem Badge */}
            <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-cyan-300/30 bg-cyan-950/60 px-4 py-1.5 text-xs font-bold text-cyan-200 shadow-xl backdrop-blur">
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-full bg-[#4285F4]"></span>
                <span className="size-2 rounded-full bg-[#EA4335]"></span>
                <span className="size-2 rounded-full bg-[#FBBC05]"></span>
                <span className="size-2 rounded-full bg-[#34A853]"></span>
              </span>
              <span>Google Cloud & Gemini 2.0 Powered</span>
            </div>

            <h1 className="text-4xl font-black leading-tight tracking-tight sm:text-6xl sm:leading-tight">
              An AI that manages your inbox while you sleep.
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Digital Twin reads, classifies, summarizes, and schedules incoming emails to Google Calendar with Meet links — keeping you in the loop with Slack approvals.
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <GoogleRevolveButton
                href={api.getGoogleAuthUrl()}
                speed="slow"
                className="!rounded-2xl"
                innerClassName="min-h-12 px-7 text-sm font-black"
              >
                Connect with Google Workspace
              </GoogleRevolveButton>

              <a
                className="inline-flex min-h-14 items-center justify-center rounded-2xl border border-cyan-200/20 bg-white/5 px-7 text-sm font-bold text-white backdrop-blur transition duration-300 hover:bg-white/10 hover:border-cyan-300"
                href="#demo"
              >
                <i className="fa-solid fa-play mr-2 text-cyan-400"></i>
                Try Live Interactive Demo
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="relative overflow-hidden border-t border-cyan-200/10 bg-[#031c20]/60 px-5 py-20 sm:px-6 lg:py-28">
        <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-cyan-500/5 blur-3xl pointer-events-none"></div>
        <div className="mx-auto max-w-6xl">
          <div className={`mx-auto mb-12 max-w-3xl text-center transition-all duration-700 ease-in-out ${revealClass('features')}`}>
            <p className="mb-3 font-mono text-xs font-black uppercase tracking-widest text-cyan-400">Core Capabilities</p>
            <h2 className="text-3xl font-black leading-tight sm:text-5xl">
              Everything your inbox needs, fully automated
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => (
              <article
                className={`group rounded-3xl border border-cyan-200/10 bg-[#051f23]/80 p-7 shadow-xl hover:-translate-y-2 hover:border-cyan-300/40 hover:bg-[#072a30] transition-all duration-500 ${revealClass('features')}`}
                key={feature.title}
                style={{ transitionDelay: visibleSections.features ? `${index * 80}ms` : '0ms' }}
              >
                <span className={`mb-6 grid size-12 place-items-center rounded-2xl bg-gradient-to-br ${feature.color} text-xl transition duration-300 group-hover:scale-110`}>
                  <i className={feature.icon}></i>
                </span>
                <h3 className="mb-2 text-lg font-black text-white">{feature.title}</h3>
                <p className="text-xs leading-relaxed text-slate-400">{feature.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive AI Triage Simulator Section */}
      <section id="demo" className="relative border-t border-cyan-200/10 bg-[#021215] px-5 py-20 sm:px-6 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto mb-12 max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/20 text-cyan-300 text-xs font-bold mb-3">
              <i className="fa-solid fa-microchip"></i> Live Twin Simulator
            </span>
            <h2 className="text-3xl font-black sm:text-5xl text-white">See the AI Twin in Action</h2>
            <p className="mt-3 text-sm text-slate-400">Click below to see how Gemini AI extracts context, schedules meetings, and calculates confidence scores.</p>
          </div>

          {/* Preset Selector */}
          <div className="flex flex-wrap items-center justify-center gap-3 mb-8">
            {demoPresets.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setActiveDemo(preset)}
                className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                  activeDemo.id === preset.id
                    ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-400/25 scale-105'
                    : 'bg-white/5 text-slate-400 hover:text-white border border-cyan-200/10'
                }`}
              >
                {preset.title}
              </button>
            ))}
          </div>

          {/* Interactive Visualizer Card */}
          <div className="grid gap-6 lg:grid-cols-2 max-w-5xl mx-auto rounded-3xl border border-cyan-300/20 bg-[#051f23]/90 p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
            {/* Left: Input Email */}
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-cyan-200/10">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Incoming Gmail Message</span>
                <span className="text-[10px] font-mono text-emerald-400">Unread in Inbox</span>
              </div>
              <div>
                <h4 className="font-bold text-base text-white">{activeDemo.subject}</h4>
                <p className="text-xs text-slate-400 font-mono mt-0.5">From: {activeDemo.from}</p>
              </div>
              <div className="p-4 rounded-2xl bg-black/30 border border-cyan-200/10 text-xs text-slate-300 leading-relaxed italic">
                "{activeDemo.snippet}"
              </div>
            </div>

            {/* Right: AI Output */}
            <div className="space-y-4 lg:border-l lg:border-cyan-200/10 lg:pl-6">
              <div className="flex items-center justify-between pb-3 border-b border-cyan-200/10">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <i className="fa-solid fa-wand-magic-sparkles text-emerald-400"></i> Gemini Autonomous Resolution
                </span>
                <span className="text-xs font-black text-emerald-300">
                  {Math.round(activeDemo.confidence * 100)}% Confidence
                </span>
              </div>

              {/* Classification Tag */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Category:</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                  activeDemo.category === 'meeting_request' ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' :
                  activeDemo.category === 'important' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                  'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}>
                  {activeDemo.category.replace('_', ' ')}
                </span>
              </div>

              {/* Summary */}
              <div className="p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-400/20 text-xs text-slate-200 leading-relaxed">
                <span className="font-bold text-cyan-300 block mb-1">Executive Summary:</span>
                "{activeDemo.summary}"
              </div>

              {/* Google Meet action if applicable */}
              {activeDemo.meetLink && (
                <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-400/30 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-blue-300 font-bold">
                    <i className="fa-solid fa-video text-base"></i>
                    <span>Auto-Generated Google Meet</span>
                  </div>
                  <span className="text-[11px] font-mono text-cyan-200 bg-white/10 px-2 py-1 rounded">
                    IST 16:00
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section id="working" className="border-t border-cyan-200/10 bg-[#031c20]/40 px-5 py-20 sm:px-6 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className={`mx-auto mb-12 max-w-3xl text-center transition-all duration-700 ease-in-out ${revealClass('working')}`}>
            <p className="mb-3 font-mono text-xs font-black uppercase tracking-widest text-cyan-400">4-Step Workflow</p>
            <h2 className="text-3xl font-black leading-tight sm:text-5xl">How Digital Twin Operates</h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { number: '01', title: 'Connect Gmail', text: 'Secure OAuth sign-in with Google Workspace permissions.' },
              { number: '02', title: 'AI Triage', text: 'Gemini Flash models classify intent and extract meeting proposals in IST.' },
              { number: '03', title: 'Human in Loop', text: 'Sensitive decisions trigger one-tap Slack or Web approval cards.' },
              { number: '04', title: 'Autonomous Action', text: 'Calendar events created with Google Meet video links automatically.' },
            ].map((step, index) => (
              <article
                className={`rounded-3xl border border-cyan-200/10 bg-[#051f23]/60 p-6 text-center transition-all duration-700 ease-in-out hover:-translate-y-2 hover:border-cyan-300/30 ${revealClass('working')}`}
                key={step.title}
                style={{ transitionDelay: visibleSections.working ? `${index * 80}ms` : '0ms' }}
              >
                <span className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-400 text-xl font-black text-white shadow-lg shadow-cyan-500/20">
                  {step.number}
                </span>
                <h3 className="mb-2 text-lg font-black text-white">{step.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing / Call to Action */}
      <section id="pricing" className="bg-[#021215] px-5 py-16 sm:px-6 lg:py-20">
        <div className={`mx-auto flex max-w-6xl flex-col gap-7 rounded-[32px] border border-cyan-300/25 bg-gradient-to-br from-[#062b30] via-[#041d22] to-[#021215] p-8 shadow-2xl shadow-black/40 transition-all duration-700 ease-in-out hover:border-cyan-300/40 sm:p-12 lg:flex-row lg:items-center lg:justify-between ${revealClass('pricing')}`}>
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/20 text-emerald-300 text-xs font-bold mb-3">
              ● Free Testing Tier
            </span>
            <h2 className="max-w-3xl text-3xl font-black leading-tight sm:text-5xl text-white">
              Start with the assistant that gives you hours back every week.
            </h2>
          </div>

          <div className="shrink-0 flex flex-col gap-3">
            <GoogleRevolveButton
              href={api.getGoogleAuthUrl()}
              speed="slow"
              className="!rounded-2xl shadow-2xl"
              innerClassName="min-h-14 px-8 text-base font-black"
            >
              Deploy Your Twin Now
            </GoogleRevolveButton>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-cyan-200/10 bg-[#021215] px-5 py-8 text-slate-500 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs">
          <p>© 2026 Digital Twin AI. Built with Google Cloud & Gemini.</p>
          <div className="flex flex-wrap gap-6 text-slate-400">
            <a className="hover:text-white transition" href="#privacy">Privacy</a>
            <a className="hover:text-white transition" href="#terms">Terms</a>
            <a className="hover:text-white transition" href="#contact">Support</a>
          </div>
        </div>
      </footer>
    </main>
  )
}
