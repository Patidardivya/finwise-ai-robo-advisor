import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '@/hooks/AuthProvider'
import { Card } from './Card'
import { ErrorState, PageSkeleton } from './States'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status, error, refreshSession } = useAuth()
  const location = useLocation()

  if (status === 'checking') return <PageSkeleton />
  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (status === 'error') {
    return (
      <Card>
        <ErrorState
          title="We couldn’t verify your session"
          description={error ?? 'Please try again before opening your workspace.'}
          onRetry={() => void refreshSession()}
        />
      </Card>
    )
  }

  // The prototype intentionally keeps demo routes available while auth is not connected.
  return <>{children}</>
}
