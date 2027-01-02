import { useState, type FormEvent } from 'react'
import { ShieldCheck, LockKeyhole, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'

import { useAuth } from '@/hooks/AuthProvider'
import { Logo } from '@/components/layout/Logo'
import { Card, CardBody } from '@/components/common/Card'
import { Button, ButtonLink } from '@/components/common/Button'
import { Field, Input } from '@/components/common/FormField'
import { request, ApiError, USE_MOCK_API } from '@/services/apiClient'
import { isValidEmail } from '@/utils/validation'
import { newPasswordError } from '../../backend/src/password-policy'

type RecoveryStep = 'request' | 'confirm' | 'complete'

function recoveryError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return 'Too many attempts. Please try again later.'
    }

    if (error.status === 503) {
      return 'Password recovery is temporarily unavailable.'
    }

    if (error.status === 400) {
      return 'The recovery code or submitted details are invalid.'
    }
  }

  return 'Unable to complete your request. Please try again.'
}

export default function ForgotPasswordPage() {
  const { signOut } = useAuth()

  const [step, setStep] = useState<RecoveryStep>('request')
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')

  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function requestRecovery(event: FormEvent) {
    event.preventDefault()

    if (pending || USE_MOCK_API) return

    setError('')
    setNotice('')

    if (!isValidEmail(email) || email.trim().length > 254) {
      setError('Enter a valid email address.')
      return
    }

    setPending(true)

    try {
      await request<{ message: string }>(
        'auth/password-reset/request',
        {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
          }),
        },
      )

      setNotice(
        'If an eligible account exists, recovery instructions will be sent to its verified email. Check your inbox and spam folder.',
      )

      setStep('confirm')
    } catch (reason) {
      setError(recoveryError(reason))
    } finally {
      setPending(false)
    }
  }

  async function resetPassword(event: FormEvent) {
    event.preventDefault()

    if (pending || USE_MOCK_API) return

    setError('')
    setNotice('')

    if (!isValidEmail(email) || email.trim().length > 254) {
      setError('Enter your registered email address.')
      return
    }

    if (!/^[0-9]{8}$/.test(token.trim())) {
      setError('Enter the 8-digit recovery code from your email.')
      return
    }

    const policyError = newPasswordError(password)

    if (policyError) {
      setError(policyError)
      return
    }

    if (password !== confirmation) {
      setError('Passwords do not match.')
      return
    }

    setPending(true)

    try {
      await request<{ message: string }>(
        'auth/password-reset/confirm',
        {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            token: token.trim(),
            newPassword: password,
            confirmPassword: confirmation,
          }),
        },
      )

      setEmail('')
      setToken('')
      setPassword('')
      setConfirmation('')

      await signOut()

      setStep('complete')
    } catch (reason) {
      setError(recoveryError(reason))
    } finally {
      setPending(false)
    }
  }

  function changeStep(nextStep: RecoveryStep) {
    setError('')
    setNotice('')
    setToken('')
    setPassword('')
    setConfirmation('')
    setStep(nextStep)
  }

  return (
    <main className="min-h-dvh bg-background px-4 py-8">
      <div className="mx-auto flex min-h-[85dvh] w-full max-w-md flex-col">

        <Link
          to="/"
          aria-label="FinWise AI home"
          className="mx-auto mb-8"
        >
          <Logo />
        </Link>

        <div className="my-auto">
          <Card>
            <CardBody className="gap-5 p-6 sm:p-8">

              <div className="flex flex-col items-center gap-3 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                  {step === 'complete' ? (
                    <ShieldCheck className="size-7" aria-hidden="true" />
                  ) : (
                    <LockKeyhole className="size-7" aria-hidden="true" />
                  )}
                </span>

                <h1 className="text-2xl font-extrabold tracking-tight">
                  {step === 'request'
                    ? 'Forgot your password?'
                    : step === 'confirm'
                      ? 'Reset your password'
                      : 'Password reset successful'}
                </h1>

                <p className="text-sm leading-relaxed text-muted-foreground">
                  {step === 'request'
                    ? 'Enter your verified email address to recover your account.'
                    : step === 'confirm'
                      ? 'Paste the recovery code from your email and choose a new password.'
                      : 'Your password has been changed. Sign in using your new password.'}
                </p>
              </div>

              {USE_MOCK_API && (
                <p role="status" className="rounded-lg bg-muted p-3 text-sm">
                  Password recovery requires a connected backend.
                </p>
              )}

              {error && (
                <p role="alert" className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive">
                  {error}
                </p>
              )}

              {notice && (
                <p role="status" className="rounded-lg bg-primary-soft p-3 text-sm">
                  {notice}
                </p>
              )}

              {step === 'request' && (
                <>
                  <form
                    noValidate
                    onSubmit={requestRecovery}
                    className="flex flex-col gap-4"
                  >
                    <Field label="Email address">
                      <Input
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        maxLength={254}
                        disabled={pending}
                        placeholder="you@example.com"
                        required
                      />
                    </Field>

                    <Button
                      type="submit"
                      loading={pending}
                      disabled={USE_MOCK_API}
                    >
                      Send recovery code
                    </Button>
                  </form>

                  <Button
                    variant="ghost"
                    disabled={pending}
                    onClick={() => changeStep('confirm')}
                  >
                    Already have a recovery code?
                  </Button>
                </>
              )}

              {step === 'confirm' && (
                <>
                  <form
                    noValidate
                    onSubmit={resetPassword}
                    className="flex flex-col gap-4"
                  >
                    <Field label="Registered email address">
                      <Input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        maxLength={254}
                        disabled={pending}
                        required
                      />
                    </Field>

                    <Field
                      label="Recovery code"
                      hint="Enter the 8-digit code. It expires after 10 minutes."
                    >
                      <Input
                        type="password"
                        value={token}
                        onChange={(event) => setToken(event.target.value)}
                        autoComplete="one-time-code"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={8}
                        inputMode="numeric"
                        disabled={pending}
                        required
                      />
                    </Field>

                    <Field
                      label="New password"
                      hint="Use 15-128 characters or a memorable passphrase."
                    >
                      <Input
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="new-password"

                        disabled={pending}
                        required
                      />
                    </Field>

                    <Field label="Confirm new password">
                      <Input
                        type="password"
                        value={confirmation}
                        onChange={(event) => setConfirmation(event.target.value)}
                        autoComplete="new-password"

                        disabled={pending}
                        required
                      />
                    </Field>

                    <Button
                      type="submit"
                      loading={pending}
                      disabled={USE_MOCK_API}
                    >
                      Reset password
                    </Button>
                  </form>

                  <Button
                    variant="ghost"
                    disabled={pending}
                    onClick={() => changeStep('request')}
                  >
                    Request another code
                  </Button>
                </>
              )}

              {step === 'complete' && (
                <ButtonLink to="/login" replace>
                  Sign in with new password
                </ButtonLink>
              )}

              {step !== 'complete' && (
                <Link
                  to="/login"
                  className="flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Back to sign in
                </Link>
              )}

            </CardBody>
          </Card>
        </div>
      </div>
    </main>
  )
}
