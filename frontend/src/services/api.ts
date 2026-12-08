const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')

let cachedCsrfToken = ''

function getCookie(name: string): string {
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'))
  return match ? decodeURIComponent(match[2]) : ''
}

async function ensureCsrfToken(): Promise<string> {
  const cookieToken = getCookie('csrftoken')
  if (cookieToken) {
    cachedCsrfToken = cookieToken
    return cookieToken
  }
  if (cachedCsrfToken) return cachedCsrfToken
  try {
    const res = await fetch(`${API_BASE}/admin/auth/csrf/`, { credentials: 'include' })
    if (res.ok) {
      const data = await res.json().catch(() => null)
      if (data?.csrfToken) {
        cachedCsrfToken = data.csrfToken
        return cachedCsrfToken
      }
    }
  } catch {
    // Ignore network errors here; the main request will surface any failure
  }
  return ''
}

export function getApiBase(): string {
  return API_BASE
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit & { isFormData?: boolean } = {}
): Promise<T> {
  const url = `${API_BASE}${path.startsWith('/') ? path : '/' + path}`
  const method = (options.method || 'GET').toUpperCase()
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  }

  if (!options.isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !headers['X-CSRFToken']) {
    const csrf = await ensureCsrfToken()
    if (csrf) {
      headers['X-CSRFToken'] = csrf
    }
  }

  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), 20000)

  let res: Response
  try {
    res = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'include',
      signal: options.signal ?? controller.signal,
    })
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('The request timed out. Please check your connection and try again.')
    }
    throw new Error('Unable to reach the server. Please check your internet connection and retry.')
  } finally {
    window.clearTimeout(timeoutId)
  }

  const contentType = res.headers.get('content-type') || ''
  if (!res.ok) {
    let msg = `Request failed (${res.status})`
    if (contentType.includes('application/json')) {
      const errData = await res.json().catch(() => null)
      msg = errData?.message || errData?.detail || msg
    }
    throw new Error(msg)
  }

  if (res.status === 204) return {} as T
  if (contentType.includes('application/json')) {
    const data = await res.json()
    if (data && typeof data === 'object' && 'csrfToken' in data && typeof data.csrfToken === 'string') {
      cachedCsrfToken = data.csrfToken
    }
    return data
  }
  return (await res.text()) as unknown as T
}

export function getBackendOrigin(): string {
  if (/^https?:\/\//i.test(API_BASE)) {
    try {
      return new URL(API_BASE).origin
    } catch {
      return ''
    }
  }
  return ''
}

export function resolveMediaUrl(url?: string | null, fallback = '/images/hero-bg.webp'): string {
  const clean = (url || '').trim()
  if (!clean) return fallback
  // Relative /media/... paths must point to the Django backend origin when frontend is hosted separately (e.g. Vercel)
  if (clean.startsWith('/media/')) {
    const origin = getBackendOrigin()
    return origin ? `${origin}${clean}` : clean
  }
  // Upgrade http:// backend media URLs to https:// on HTTPS pages to prevent mixed-content blocking
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    clean.startsWith('http://') &&
    !clean.startsWith('http://localhost')
  ) {
    return clean.replace(/^http:\/\//i, 'https://')
  }
  return clean
}

export function formatINR(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (Number.isNaN(num)) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num)
}
