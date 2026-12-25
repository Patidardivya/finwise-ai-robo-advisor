import type { AuthService } from '@/types/auth'

/**
 * Placeholder adapter: no authentication API contract exists yet.
 * Connect these methods only after session, CSRF, request and error behavior are agreed with the backend team.
 * This prototype never persists passwords or authentication tokens in browser storage.
 */
export class AuthNotConfiguredError extends Error {
  constructor() {
    super('Authentication is not connected yet. No account was created and no sign-in was performed.')
    this.name = 'AuthNotConfiguredError'
  }
}

function notConfigured(): Promise<never> {
  return Promise.reject(new AuthNotConfiguredError())
}

export const authService: AuthService = {
  getSession: () => notConfigured(),
  signIn: () => notConfigured(),
  register: () => notConfigured(),
  signOut: () => notConfigured(),
}
