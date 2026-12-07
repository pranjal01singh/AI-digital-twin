import { useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import logoImg from '../assets/Logo.jpg'
import { useAuth } from '../context/AuthContext'

export default function AuthSuccessPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { loginWithToken } = useAuth()

  useEffect(() => {
    const token = searchParams.get('token')
    if (token) {
      loginWithToken(token)
      const timer = setTimeout(() => {
        navigate('/dashboard')
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [searchParams, navigate, loginWithToken])

  return (
    <main className="grid min-h-screen place-items-center bg-[#031c20] px-5 text-white">
      <div className="max-w-md rounded-[28px] border border-emerald-300/20 bg-[#062b30]/80 p-8 text-center shadow-2xl shadow-black/30 backdrop-blur-xl">
        <img className="mx-auto mb-5 size-16 rounded-2xl object-cover" src={logoImg} alt="Logo" />
        <h1 className="text-3xl font-black">Authentication Complete</h1>
        <p className="mt-3 text-slate-300">Your Google session is authenticated. Redirecting to workspace...</p>
        <Link
          to="/dashboard"
          className="mt-7 inline-flex min-h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-[#00f5ff] via-[#4cff8f] to-[#fff45f] px-6 font-black text-[#021416] cursor-pointer shadow-lg"
        >
          Go to Dashboard
        </Link>
      </div>
    </main>
  )
}
