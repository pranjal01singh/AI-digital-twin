import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { api, getAuthToken, setAuthToken } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(getAuthToken())
  const [loading, setLoading] = useState(true)

  const logout = useCallback(() => {
    if (getAuthToken()) {
      api.logout().catch(() => {})
    }
    setAuthToken(null)
    setToken(null)
    setUser(null)
  }, [])

  const loadUserProfile = useCallback(async () => {
    const currentToken = getAuthToken()
    if (!currentToken) {
      setUser(null)
      setLoading(false)
      return
    }

    try {
      const data = await api.getMe()
      setUser(data.user)
    } catch (err) {
      console.error('Failed to load user profile:', err)
      // Invalid token
      logout()
    } finally {
      setLoading(false)
    }
  }, [logout])

  useEffect(() => {
    let cancelled = false

    async function syncProfile() {
      const currentToken = getAuthToken()
      if (!currentToken) {
        if (!cancelled) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      try {
        const data = await api.getMe()
        if (!cancelled) setUser(data.user)
      } catch (err) {
        console.error('Failed to load user profile:', err)
        if (!cancelled) logout()
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    syncProfile()
    return () => {
      cancelled = true
    }
  }, [token, logout])

  const loginWithToken = (newToken, userData = null) => {
    setAuthToken(newToken)
    setToken(newToken)
    if (userData) setUser(userData)
  }

  const refreshUser = () => {
    return loadUserProfile()
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, loginWithToken, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
