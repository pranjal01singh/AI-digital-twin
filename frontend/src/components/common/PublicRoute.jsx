import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function PublicRoute() {
  const { token, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-[#021215] flex items-center justify-center text-cyan-400">
        <i className="fa-solid fa-spinner fa-spin text-3xl"></i>
      </div>
    )
  }

  if (token) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}
