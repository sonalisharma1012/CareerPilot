export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:5000'
).replace(/\/+$/, '')
export const AUTH_TOKEN_KEY = 'careerpilot_token'
export const AUTH_EXPIRED_EVENT = 'careerpilot:auth-expired'

export class ApiError extends Error {
  constructor(message, { status, errors = [] } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = errors
  }
}

export function getAuthToken() {
  try {
    return window.sessionStorage.getItem(AUTH_TOKEN_KEY)
  } catch {
    throw new Error('Browser session storage is unavailable. Enable it and sign in again.')
  }
}

export function storeAuthToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('The server did not return a valid sign-in token.')
  }

  try {
    window.sessionStorage.setItem(AUTH_TOKEN_KEY, token)
  } catch {
    throw new Error('Session could not be saved. Enable browser storage and sign in again.')
  }
}

export function clearAuthToken() {
  try {
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    throw new Error('Your session could not be cleared because browser storage is unavailable.')
  }
}

export async function apiRequest(path, {
  method = 'GET',
  body,
  authenticated = true,
  signal,
} = {}) {
  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (authenticated) {
    const token = getAuthToken()
    if (!token) {
      throw new ApiError('Sign in to continue.', { status: 401 })
    }
    headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw error
    }
    throw new Error('CareerPilot server se connect nahi ho pa raha. Server check karke phir try karein.')
  }

  let result
  try {
    result = await response.json()
  } catch {
    throw new ApiError('The server returned an invalid response. Please try again later.', {
      status: response.status,
    })
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new ApiError('The server returned an invalid response. Please try again later.', {
      status: response.status,
    })
  }

  if (!response.ok) {
    const isExpiredSession = response.status === 401 && authenticated
    if (isExpiredSession) {
      try {
        clearAuthToken()
      } finally {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
      }
    }

    const message = isExpiredSession
      ? 'Your session is missing, invalid, or expired. Please sign in again.'
      : result.message || 'The request could not be completed.'
    throw new ApiError(message, {
      status: response.status,
      errors: Array.isArray(result.errors) ? result.errors : [],
    })
  }

  return result
}
