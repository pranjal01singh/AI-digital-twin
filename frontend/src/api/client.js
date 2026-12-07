const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000')

export function getAuthToken() {
  return localStorage.getItem('digitalTwinToken')
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('digitalTwinToken', token)
  } else {
    localStorage.removeItem('digitalTwinToken')
  }
}

export async function apiRequest(endpoint, options = {}) {
  const token = getAuthToken()
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  })

  const text = await response.text()
  let data
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    data = {}
  }

  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed with status ${response.status}`)
  }

  return data
}

export async function runTriageCycleStream(onProgress, options = {}) {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE}/emails/my/run-cycle/stream`, {
    signal: options.signal,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })

  if (!response.ok) {
    const text = await response.text()
    let data
    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      data = {}
    }
    throw new Error(data.error || data.message || `Request failed with status ${response.status}`)
  }

  if (!response.body) {
    return apiRequest('/emails/my/run-cycle')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finalResult = null

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() || ''

    for (const block of blocks) {
      if (!block.trim()) continue
      let eventName = 'message'
      const dataLines = []

      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim()
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim())
        }
      }

      if (dataLines.length === 0) continue
      const payload = JSON.parse(dataLines.join('\n'))

      if (eventName === 'progress') {
        if (typeof onProgress === 'function') onProgress(payload)
      } else if (eventName === 'error_result') {
        throw new Error(payload.message || payload.error || 'Cycle failed')
      } else if (eventName === 'complete') {
        finalResult = payload
      }
    }
  }

  return finalResult || { processed: 0, skipped: 0, results: [], errors: [] }
}

export const api = {
  // Auth
  login: (email, password) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => apiRequest('/auth/logout', { method: 'POST', keepalive: true }),
  requestOtp: (formData) => apiRequest('/auth/register/request-otp', { method: 'POST', body: JSON.stringify(formData) }),
  verifyOtp: (email, otp) => apiRequest('/auth/register/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }) }),
  getMe: () => apiRequest('/auth/me'),
  getGoogleAuthUrl: (token) => `${API_BASE}/auth/google?token=${token || ''}`,

  // Emails & Triage
  getHistory: () => apiRequest('/emails/my/history'),
  getTriageStatus: () => apiRequest('/emails/my/triage-status'),
  runTriageCycle: () => apiRequest('/emails/my/run-cycle'),
  runTriageCycleStream,
  clearHistory: () => apiRequest('/emails/my/history', { method: 'DELETE' }),
  deleteAction: (id) => apiRequest(`/emails/actions/${id}`, { method: 'DELETE' }),
  syncCleanHistory: () => apiRequest('/emails/my/sync-clean', { method: 'POST' }),
  approveAction: (id) => apiRequest(`/emails/actions/${id}/approve`, { method: 'POST' }),
  rejectAction: (id) => apiRequest(`/emails/actions/${id}/reject`, { method: 'POST' })
}
