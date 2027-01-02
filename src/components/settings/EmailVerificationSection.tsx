import { useEffect, useState, type FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'

import { useAuth } from '@/hooks/AuthProvider'
import {
  ApiError,
  getAccessToken,
  request,
  USE_MOCK_API,
} from '@/services/apiClient'

import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input } from '@/components/common/FormField'

interface VerificationStatus {
  verified: boolean
  deliveryAvailable: boolean
}

function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Please sign in again.'
    if (error.status === 429) return 'Too many requests. Please wait before trying again.'
    if (error.status === 409) return 'Your verification status may have changed. Reopen Settings.'
    if (error.status === 503) return 'Email verification is temporarily unavailable.'
    if (error.status === 400) return 'The verification code is invalid, expired or already used.'
  }

  return 'Unable to complete email verification. Please try again.'
}

export function EmailVerificationSection({ onVerified }: { onVerified?: () => void } = {}) {
  const { user } = useAuth()

  if (USE_MOCK_API || !user) return null

  return (
    <VerificationPanel
      key={user.id}
      email={user.email}
      onVerified={onVerified}
    />
  )
}

function VerificationPanel({ email, onVerified }: { email: string; onVerified?: () => void }) {
  const [status, setStatus] =
    useState<VerificationStatus | null>(null)

  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [code, setCode] = useState('')
  const [pending, setPending] =
    useState<'send' | 'verify' | null>(null)

  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [resendUntil, setResendUntil] = useState(0)
  const [remaining, setRemaining] = useState(0)

  useEffect(() => {
    if (!resendUntil) return

    const update = () => {
      const seconds = Math.max(
        0,
        Math.ceil((resendUntil - Date.now()) / 1000),
      )

      setRemaining(seconds)

      if (seconds === 0) setResendUntil(0)
    }

    update()

    const timer = window.setInterval(update, 1000)

    return () => window.clearInterval(timer)
  }, [resendUntil])

  useEffect(() => {
    if (status?.verified) onVerified?.()
  }, [status?.verified, onVerified])

  useEffect(() => {
    const controller = new AbortController()
    const session = getAccessToken()
    let active = true

    setLoading(true)
    setStatus(null)
    setError('')

    async function loadStatus() {
      try {
        const result = await request<VerificationStatus>(
          'auth/email-verification/status',
          { signal: controller.signal },
        )

        if (
          typeof result.verified !== 'boolean' ||
          typeof result.deliveryAvailable !== 'boolean'
        ) {
          throw new Error('Invalid verification status.')
        }

        if (active && getAccessToken() === session) {
          setStatus(result)
        }
      } catch (reason) {
        if (active && getAccessToken() === session) {
          setError(errorMessage(reason))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadStatus()

    return () => {
      active = false
      controller.abort()
    }
  }, [retry])

  async function sendCode() {
    if (pending || !status?.deliveryAvailable || status.verified || Date.now() < resendUntil) {
      return
    }

    const session = getAccessToken()

    if (!session) return

    setPending('send')
    setError('')
    setNotice('')

    try {
      await request<{ message: string }>(
        'auth/email-verification/request',
        {
          method: 'POST',
          body: JSON.stringify({}),
        },
      )

      if (getAccessToken() !== session) return

      setCode('')
      setRemaining(60)
      setResendUntil(Date.now() + 60_000)
      setNotice(
        'Verification email requested. Check your inbox and spam folder. Wait at least one minute before requesting another code.',
      )
    } catch (reason) {
      if (getAccessToken() === session) {
        setError(errorMessage(reason))
      }
    } finally {
      setPending(null)
    }
  }

  async function verifyEmail(event: FormEvent) {
    event.preventDefault()

    if (pending || !status || status.verified) return

    setError('')
    setNotice('')

    const token = code.trim()

    if (!/^[0-9]{8}$/.test(token)) {
      setError('Enter the 8-digit verification code from your email.')
      return
    }

    const session = getAccessToken()

    if (!session) return

    setPending('verify')

    try {
      const result = await request<{ verified: boolean }>(
        'auth/email-verification/confirm',
        {
          method: 'POST',
          body: JSON.stringify({ token }),
        },
      )

      if (getAccessToken() !== session) return

      if (result.verified !== true) {
        throw new Error('Invalid verification response.')
      }

      setStatus({
        ...status,
        verified: true,
      })

      setNotice('Your email address has been verified successfully.')
    } catch (reason) {
      if (getAccessToken() === session) {
        setError(errorMessage(reason))
      }
    } finally {
      setCode('')
      setPending(null)
    }
  }

  return (
    <div className={onVerified ? "flex flex-col gap-4" : "mb-4 flex flex-col gap-4 border-b border-border pb-4"}>
      <div className="flex items-center gap-3">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"
          aria-hidden="true"
        >
          <ShieldCheck className="size-4" />
        </span>

        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="text-sm font-semibold">
            Email verification
          </h3>

          <span className="break-all text-xs text-muted-foreground">
            {email}
          </span>
        </div>

        {status && (
          <Badge tone={status.verified ? 'primary' : 'warning'}>
            {status.verified ? 'Verified' : 'Unverified'}
          </Badge>
        )}
      </div>

      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          Checking verification status...
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-lg bg-primary-soft p-3 text-sm text-foreground"
        >
          {notice}
        </p>
      )}

      {!loading && !status && (
        <Button
          variant="secondary"
          onClick={() => setRetry((value) => value + 1)}
        >
          Retry
        </Button>
      )}

      {status?.verified && (
        <p className="text-xs text-muted-foreground">
          Ownership of this email address has been confirmed.
        </p>
      )}

      {status && !status.verified && (
        <>
          {!status.deliveryAvailable && (
            <p className="text-sm text-muted-foreground">
              Sending verification emails is currently unavailable.
              You can still enter a previously received valid code.
            </p>
          )}

          <Button
            variant="secondary"
            loading={pending === 'send'}
            disabled={
              pending !== null || !status.deliveryAvailable || remaining > 0
            }
            onClick={sendCode}
          >
            {remaining > 0 ? 'Resend in ' + remaining + 's' : 'Send verification code'}
          </Button>

          <form
            noValidate
            onSubmit={verifyEmail}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <Field
              label="Verification code"
              hint="Enter the 8-digit code. It expires after 10 minutes."
            >
              <Input
                type="password"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="one-time-code"
                inputMode="numeric"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={8}
                disabled={pending !== null}
                required
              />
            </Field>

            <Button
              type="submit"
              loading={pending === 'verify'}
              disabled={pending !== null || !code.trim()}
            >
              {onVerified ? 'Verify & continue' : 'Verify email'}
            </Button>
          </form>
        </>
      )}
    </div>
  )
}
