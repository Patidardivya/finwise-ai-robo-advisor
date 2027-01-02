/** Browser requests are limited to the Express API. Never put secrets in VITE_* variables. */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
export const USE_MOCK_API = API_BASE_URL.length === 0

export const AUTH_EXPIRED_EVENT = 'finwise-auth-expired'

let accessToken: string | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function getAccessToken() {
  return accessToken
}

export class ApiError extends Error {
  readonly status: number | null
  readonly code?: string

  constructor(message: string, status: number | null, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export class ApiContractNotConfiguredError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ApiContractNotConfiguredError'
  }
}

function apiUrl(path: string) {
  if (API_BASE_URL === '/api') {
    const url = new URL(
      path.replace(/^\/+/, ''),
      `${window.location.origin}/api/`,
    )

    if (
      url.origin !== window.location.origin ||
      !url.pathname.startsWith('/api/')
    ) {
      throw new ApiError('Invalid API path.', null, 'API_CONFIG_INVALID')
    }

    return url
  }
  if (USE_MOCK_API) {
    throw new ApiContractNotConfiguredError('Set VITE_API_BASE_URL to the Express API before making backend requests.')
  }

  let base: URL
  try {
    base = new URL(API_BASE_URL)
  } catch {
    throw new ApiError('VITE_API_BASE_URL must be an absolute HTTP or HTTPS URL.', null, 'API_CONFIG_INVALID')
  }
  if (!['http:', 'https:'].includes(base.protocol) || base.search || base.hash || base.username || base.password) {
    throw new ApiError('VITE_API_BASE_URL must be an HTTP or HTTPS base URL without credentials, a query or a fragment.', null, 'API_CONFIG_INVALID')
  }
  const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
  if (base.protocol !== 'https:' && !isLocalHost) {
    throw new ApiError('Use HTTPS for the Express API outside local development.', null, 'API_CONFIG_INVALID')
  }
  const basePath = `${base.origin}${base.pathname.replace(/\/+$/, '')}/`
  const url = new URL(path.replace(/^\/+/, ''), basePath)
  if (!url.href.startsWith(basePath)) {
    throw new ApiError('Invalid API path.', null, 'API_CONFIG_INVALID')
  }
  return url
}

async function send(path: string, init: RequestInit) {
  const url = apiUrl(path)
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData
  if (init.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  try {
    const token = accessToken
    const publicAuth = ['auth/login', 'auth/register', 'auth/password-reset/request', 'auth/password-reset/confirm'].includes(
      path.replace(/^\/+/, ''),
    )

    if (token && !publicAuth) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    const response = await fetch(url, {
      ...init,
      credentials: 'omit',
      redirect: 'error',
      headers,
    })

    if (
      response.status === 401 &&
      token &&
      !publicAuth &&
      accessToken === token
    ) {
      setAccessToken(null)
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
    }

    return response
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : ''
    throw new ApiError(`Could not connect to the Express API.${detail}`, null, 'API_UNAVAILABLE')
  }
}

async function throwResponseError(response: Response): Promise<never> {
  let message = `The Express API returned an unsuccessful response (${response.status}).`
  let code: string | undefined
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object') {
      const error = 'error' in body ? body.error : body
      if (typeof error === 'string') { message = error } else if (error && typeof error === 'object') {
        if ('message' in error && typeof error.message === 'string') message = error.message
        if ('code' in error && typeof error.code === 'string') code = error.code
      }
    }
  } catch {
    // Keep the explicit HTTP status message when an error body is missing or not JSON.
  }
  throw new ApiError(message, response.status, code)
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await send(path, init)
  if (!response.ok) return throwResponseError(response)
  if (response.status === 204) {
    throw new ApiError('The Express API returned no content where a JSON response was expected.', response.status)
  }
  if (!response.headers.get('content-type')?.toLowerCase().includes('json')) {
    throw new ApiError('The Express API returned a response that was not JSON.', response.status, 'INVALID_RESPONSE')
  }

  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError('The Express API returned an invalid JSON response.', response.status, 'INVALID_RESPONSE')
  }
}

export async function requestNoContent(path: string, init: RequestInit = {}): Promise<void> {
  const response = await send(path, init)
  if (!response.ok) return throwResponseError(response)
  if (response.status === 204) return
  try {
    const body = await response.text()
    if (body.trim()) {
      throw new ApiError('The Express API returned a response body where no content was expected.', response.status)
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('The Express API response could not be read.', response.status, 'INVALID_RESPONSE')
  }
}

/** Simulated network latency for mock responses. */
export function mockDelay<T>(value: T, ms = 450): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms))
}
