export interface SignInInput {
  email: string
  password: string
}

export interface RegistrationInput extends SignInInput {
  name: string
}

export interface AuthenticatedUser {
  id: string
  name: string
  email: string
}

export interface AuthService {
  getSession(): Promise<AuthenticatedUser | null>
  signIn(input: SignInInput): Promise<AuthenticatedUser>
  register(input: RegistrationInput): Promise<AuthenticatedUser>
  signOut(): Promise<void>
}
