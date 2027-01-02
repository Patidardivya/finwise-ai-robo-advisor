import { useCallback } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router'

import { useAuth } from '@/hooks/AuthProvider'
import { Logo } from '@/components/layout/Logo'
import { Card, CardBody } from '@/components/common/Card'
import { Button } from '@/components/common/Button'
import { EmailVerificationSection } from '@/components/settings/EmailVerificationSection'
import { postLoginDestination } from '@/utils/authNavigation'

export default function VerifyEmailPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const destination = postLoginDestination(
    (location.state as { from?: unknown } | null)?.from,
  )

  const continueToWorkspace = useCallback(() => {
    navigate(destination, { replace: true })
  }, [destination, navigate])

  if (!user) return <Navigate to="/login" replace />

  return (
    <main className="min-h-dvh bg-background px-4 py-8">
      <div className="mx-auto flex min-h-[85dvh] w-full max-w-md flex-col">
        <div className="mx-auto mb-8">
          <Logo />
        </div>

        <div className="my-auto">
          <Card>
            <CardBody className="gap-6 p-6 sm:p-8">
              <div className="flex flex-col items-center gap-3 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                  <ShieldCheck
                    className="size-7"
                    aria-hidden="true"
                  />
                </span>

                <h1 className="text-2xl font-extrabold tracking-tight">
                  Verify your email
                </h1>

                <p className="text-sm leading-relaxed text-muted-foreground">
                  Confirm your email address to help protect your account
                  and prepare it for password recovery.
                </p>
              </div>

              <EmailVerificationSection
                onVerified={continueToWorkspace}
              />

              <Button
                variant="ghost"
                onClick={continueToWorkspace}
              >
                Skip for now
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                You can verify your email later in Settings.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </main>
  )
}
