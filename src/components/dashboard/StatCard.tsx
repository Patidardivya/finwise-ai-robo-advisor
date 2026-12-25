import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { Card } from '@/components/common/Card'
import { cn } from '@/utils/cn'

interface StatCardProps {
  label: string
  value: string
  icon: ReactNode
  explanation: string
  /** Change versus the previous period, already formatted. */
  change?: { text: string; direction: 'up' | 'down' | 'flat'; favorable?: boolean }
  children?: ReactNode
}

export function StatCard({ label, value, icon, explanation, change, children }: StatCardProps) {
  const ChangeIcon = change?.direction === 'up' ? ArrowUpRight : change?.direction === 'down' ? ArrowDownRight : Minus
  return (
    <Card className="gap-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
        <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-foreground/80 [&_svg]:size-[18px]" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="tabular font-mono text-2xl font-semibold tracking-tight">{value}</p>
        {change && (
          <p
            className={cn(
              'flex items-center gap-1 text-xs font-semibold',
              change.favorable === undefined
                ? 'text-muted-foreground'
                : change.favorable
                  ? 'text-primary-strong'
                  : 'text-warning',
            )}
          >
            <ChangeIcon className="size-3.5" aria-hidden="true" />
            {change.text}
          </p>
        )}
      </div>
      {children}
      <p className="mt-auto border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{explanation}</p>
    </Card>
  )
}
