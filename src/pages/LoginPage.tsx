import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { AuthNotConfiguredError } from '@/services/authService'
import { ApiError, request } from '@/services/apiClient'
import { postLoginDestination } from '@/utils/authNavigation'
import { useAuth } from '@/hooks/AuthProvider'
import { Button } from '@/components/common/Button'
import { Card, CardBody } from '@/components/common/Card'
import { Field, Input } from '@/components/common/FormField'
import { DashboardPreview } from '@/components/landing/DashboardPreview'
import { Logo } from '@/components/layout/Logo'
import { isValidEmail } from '@/utils/validation'
import { newPasswordError, isExistingPasswordValid } from '../../backend/src/password-policy'

type FormMode = 'login' | 'register'
type FormErrors = Partial<Record<'name' | 'email' | 'password' | 'confirmPassword', string>>

export default function LoginPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn, register } = useAuth()
  const mode: FormMode = params.get('mode') === 'register' ? 'register' : 'login'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function changeMode(nextMode: FormMode) {
    setParams(nextMode === 'register' ? { mode: 'register' } : {}, { replace: true })
    setErrors({})
    setSubmitError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: FormErrors = {}
    if (mode === 'register' && !name.trim()) nextErrors.name = 'Enter your name.'
    else if (mode === 'register' && name.trim().length > 60) nextErrors.name = 'Keep your name under 60 characters.'
    if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address.'
    if (!password) {
      nextErrors.password = 'Enter your password.'
    } else if (mode === 'register') {
      const policyError = newPasswordError(password)

      if (policyError) nextErrors.password = policyError
    } else if (!isExistingPasswordValid(password)) {
      nextErrors.password = 'Password must be 128 characters or fewer.'
    }
    if (mode === 'register' && password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'

    setErrors(nextErrors)
    setSubmitError(null)
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    try {
      if (mode === 'register') {
        await register({ name: name.trim(), email: email.trim(), password })
      } else {
        await signIn({ email: email.trim(), password })
      }
      const destination = postLoginDestination(
        (location.state as { from?: unknown } | null)?.from,
      )

      try {
        const verification = await request<{
          verified: boolean
          deliveryAvailable: boolean
        }>(
          'auth/email-verification/status',
          { signal: AbortSignal.timeout(5000) },
        )

        if (
          verification.verified === false &&
          verification.deliveryAvailable === true
        ) {
          navigate('/verify-email', {
            replace: true,
            state: { from: destination },
          })
          return
        }
      } catch {
        // Optional email verification must not block sign-in
        // when the service is unavailable.
      }

      navigate(destination, { replace: true })
    } catch (error) {
      if (
        mode === 'register' &&
        error instanceof ApiError &&
        error.status === 409
      ) {
        setErrors({
          email: 'An account already exists with this email. Please sign in instead.',
        })
        return
      }

      setSubmitError(
        error instanceof AuthNotConfiguredError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'We could not complete that request. Please try again later.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-2">
      <aside className="relative hidden min-h-dvh flex-col justify-between overflow-hidden bg-inverse p-8 text-inverse-foreground lg:flex xl:p-12">
        <div className="absolute -top-20 -right-28 size-96 rounded-full bg-ai/15 blur-3xl" aria-hidden="true" />
        <div className="absolute bottom-0 -left-20 size-80 rounded-full bg-primary/15 blur-3xl" aria-hidden="true" />
        <Link to="/" aria-label="FinWise AI home" className="relative z-10 w-fit rounded-lg"><Logo /></Link>
        <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-6 py-10">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <LockKeyhole className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-balance xl:text-4xl">Make money feel more understandable.</h1>
            <p className="mt-3 text-sm leading-relaxed text-inverse-foreground/75 xl:text-base">
              FinWise AI brings everyday money tools and accessible financial learning together. Start with a clear view, then explore at your pace.
            </p>
          </div>
          <DashboardPreview compact />
        </div>
        <p className="relative z-10 flex items-center gap-2 text-xs leading-relaxed text-inverse-muted">
          <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
          Authentication uses the FinWise AI backend when configured.
        </p>
      </aside>

      <main className="flex min-h-dvh flex-col px-4 py-6 sm:px-8 lg:px-10">
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
          <Link to="/" aria-label="FinWise AI home" className="mb-8 w-fit rounded-lg lg:hidden"><Logo /></Link>
          <div className="my-auto py-6">
            <Card className="overflow-hidden">
              <div className="border-b border-border bg-card px-5 py-5 sm:px-7">
                <p className="text-xs font-extrabold tracking-[0.14em] text-primary-strong uppercase">FinWise AI account</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {mode === 'register' ? 'A simple profile is all you need to get started.' : 'Sign in to continue to your FinWise AI workspace.'}
                </p>
              </div>
              <CardBody className="gap-5 px-5 py-5 sm:px-7 sm:py-6">
                <div role="status" className="rounded-lg border border-ai/20 bg-ai-soft/60 px-3 py-2.5 text-xs leading-relaxed text-ai-foreground">
                  Sign in or register using the FinWise AI backend. Your session ends when you reload or close this page.
                </div>
                <div className="grid grid-cols-2 rounded-lg border border-border bg-muted p-1" role="group" aria-label="Authentication mode">
                  <button
                    type="button"
                    aria-pressed={mode === 'login'}
                    onClick={() => changeMode('login')}
                    className={`rounded-md px-3 py-2 text-sm font-bold transition-colors ${mode === 'login' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === 'register'}
                    onClick={() => changeMode('register')}
                    className={`rounded-md px-3 py-2 text-sm font-bold transition-colors ${mode === 'register' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Create Account
                  </button>
                </div>
                <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
                  {mode === 'register' && (
                    <Field label="Full name" error={errors.name}>
                      <Input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={70} />
                    </Field>
                  )}
                  <Field label="Email address" error={errors.email}>
                    <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
                  </Field>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-password" className="text-sm font-semibold">Password</label>
                    <div className="relative">
                      <Input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}

                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={errors.password ? 'auth-password-error' : undefined}
                        className="pr-12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((show) => !show)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                      </button>
                    </div>
                    {mode === 'register' && (
                      <p className="text-xs text-muted-foreground">
                        Use 15-128 characters. A memorable passphrase works well.
                      </p>
                    )}
                    {errors.password && <p id="auth-password-error" role="alert" className="text-xs font-medium text-destructive">{errors.password}</p>}
                  </div>
                  {mode === 'register' && (
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="auth-confirm-password" className="text-sm font-semibold">Confirm password</label>
                      <div className="relative">
                        <Input
                          id="auth-confirm-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                          autoComplete="new-password"

                          aria-invalid={Boolean(errors.confirmPassword)}
                          aria-describedby={errors.confirmPassword ? 'auth-confirm-password-error' : undefined}
                          className="pr-12"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((show) => !show)}
                          aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                          className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          {showConfirmPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                        </button>
                      </div>
                      {errors.confirmPassword && <p id="auth-confirm-password-error" role="alert" className="text-xs font-medium text-destructive">{errors.confirmPassword}</p>}
                    </div>
                  )}
                  {submitError && (
                    <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive-soft px-3 py-2.5 text-sm leading-relaxed text-destructive">
                      {submitError}
                    </p>
                  )}
                  {mode === 'login' && (
                    <Link
                      to="/forgot-password"
                      className="self-end text-sm font-semibold text-primary-strong hover:underline"
                    >
                      Forgot password?
                    </Link>
                  )}
                  <Button type="submit" loading={submitting} className="mt-1 w-full">
                    {mode === 'register' ? 'Create Account' : 'Sign In'}
                  </Button>
                </form>
                <p className="text-center text-sm text-muted-foreground">
                  {mode === 'register' ? 'Already have an account?' : 'New to FinWise AI?'}{' '}
                  <button
                    type="button"
                    onClick={() => changeMode(mode === 'register' ? 'login' : 'register')}
                    className="font-bold text-primary-strong hover:underline"
                  >
                    {mode === 'register' ? 'Sign in' : 'Create account'}
                  </button>
                </p>
              </CardBody>
            </Card>
          </div>
          <p className="pb-2 text-center text-xs leading-relaxed text-muted-foreground">
            General financial education only. This prototype does not provide personalized financial, tax or investment advice.
          </p>
        </div>
      </main>
    </div>
  )
}
