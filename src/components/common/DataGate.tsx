import type { ReactNode } from 'react'
import { useFinance } from '@/hooks/FinanceProvider'
import { Card } from './Card'
import { ErrorState, PageSkeleton } from './States'

/** Renders loading and error states for pages that depend on finance data. */
export function DataGate({ children }: { children: ReactNode }) {
  const { status, loadError, reload } = useFinance()
  if (status === 'loading') return <PageSkeleton label="Loading your financial data…" />
  if (status === 'error') {
    return (
      <Card>
        <ErrorState
          title="We couldn’t load your finances"
          description={loadError ?? 'The finance service could not load data. Please try again.'}
          onRetry={reload}
        />
      </Card>
    )
  }
  return <>{children}</>
}
