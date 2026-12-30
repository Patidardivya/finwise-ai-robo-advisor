import type {
  AuthService,
  AuthenticatedUser,
  SignInInput,
  RegistrationInput,
} from '@/types/auth'

import {
  request,
  ApiError,
  USE_MOCK_API,
  getAccessToken,
  setAccessToken,
} from './apiClient'

export class AuthNotConfiguredError extends Error {
  constructor() {
    super('Authentication API is not configured.')
    this.name = 'AuthNotConfiguredError'
  }
}

interface LoginResponse {
  message: string
  token: string
  user: AuthenticatedUser
}

interface UserResponse {
  user: AuthenticatedUser
}

function requireConfiguration() {
  if (USE_MOCK_API) {
    throw new AuthNotConfiguredError()
  }
}

function validateUser(user: AuthenticatedUser): AuthenticatedUser {
  if (
    !user ||
    typeof user.id !== 'string' ||
    typeof user.name !== 'string' ||
    typeof user.email !== 'string'
  ) {
    throw new Error('Invalid user response from backend.')
  }

  return user
}

async function signIn(
  input: SignInInput
): Promise<AuthenticatedUser> {
  requireConfiguration()

  const result = await request<LoginResponse>('auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })

  const user = validateUser(result.user)

  if (typeof result.token !== 'string' || !result.token) {
    throw new Error('Authentication token was not received.')
  }

  setAccessToken(result.token)

  return user
}

export const authService: AuthService = {
  async getSession() {
    requireConfiguration()

    if (!getAccessToken()) {
      return null
    }

    try {
      const result = await request<UserResponse>('auth/me')
      return validateUser(result.user)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAccessToken(null)
        return null
      }

      throw error
    }
  },

  signIn,

  async register(input: RegistrationInput) {
    requireConfiguration()

    await request<UserResponse>('auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    })

    try {
      return await signIn({
        email: input.email,
        password: input.password,
      })
    } catch {
      throw new Error(
        'Account created successfully. Please sign in separately.'
      )
    }
  },

  async signOut() {
    setAccessToken(null)
  },
}