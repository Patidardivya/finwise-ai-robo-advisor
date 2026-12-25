import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authService, AuthNotConfiguredError } from '@/services/authService'
import type { AuthenticatedUser, RegistrationInput, SignInInput } from '@/types/auth'

export type AuthStatus = 'checking' | 'authenticated' | 'anonymous' | 'unavailable' | 'error'

interface AuthContextValue {
  status: AuthStatus
  user: AuthenticatedUser | null
  error: string | null
  refreshSession: () => Promise<void>
  signIn: (input: SignInInput) => Promise<void>
  register: (input: RegistrationInput) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Authentication could not be completed.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('checking')
  const [user, setUser] = useState<AuthenticatedUser | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refreshSession = useCallback(async () => {
    setStatus('checking')
    setError(null)
    try {
      const sessionUser = await authService.getSession()
      setUser(sessionUser)
      setStatus(sessionUser ? 'authenticated' : 'anonymous')
    } catch (reason) {
      setUser(null)
      if (reason instanceof AuthNotConfiguredError) {
        setStatus('unavailable')
      } else {
        setStatus('error')
        setError(messageOf(reason))
      }
    }
  }, [])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  const signIn = useCallback(async (input: SignInInput) => {
    const signedInUser = await authService.signIn(input)
    setUser(signedInUser)
    setStatus('authenticated')
    setError(null)
  }, [])

  const register = useCallback(async (input: RegistrationInput) => {
    const registeredUser = await authService.register(input)
    setUser(registeredUser)
    setStatus('authenticated')
    setError(null)
  }, [])

  const signOut = useCallback(async () => {
    await authService.signOut()
    setUser(null)
    setStatus('anonymous')
    setError(null)
  }, [])

  const value = useMemo(
    () => ({ status, user, error, refreshSession, signIn, register, signOut }),
    [status, user, error, refreshSession, signIn, register, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
