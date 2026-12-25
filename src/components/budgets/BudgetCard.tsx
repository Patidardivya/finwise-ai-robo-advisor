import { Pencil, Trash2 } from 'lucide-react'
import type { BudgetStatus } from '@/utils/finance'
import { getCategory } from '@/data/categories'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { Card } from '@/components/common/Card'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { CategoryIcon } from '@/components/common/CategoryIcon'
import { ProgressBar } from '@/components/common/ProgressBar'
import { formatPercent } from '@/utils/format'

const STATE = {
  'on-track': { tone: 'primary', label: 'Within plan', bar: 'primary' },
  'near-limit': { tone: 'warning', label: 'Close to limit', bar: 'warning' },
  over: { tone: 'destructive', label: 'Above plan', bar: 'destructive' },
} as const

interface BudgetCardProps {
  status: BudgetStatus
  onEdit: () => void
  onDelete: () => void
}

export function BudgetCard({ status, onEdit, onDelete }: BudgetCardProps) {
  const { money } = usePreferences()
  const { budget, spent, remaining, ratio, state } = status
  const meta = STATE[state]
  const label = getCategory(budget.category).label

  return (
    <Card className="gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <CategoryIcon category={budget.category} />
          <div className="flex min-w-0 flex-col">
            <h3 className="truncate text-sm font-bold">{label}</h3>
            <p className="text-xs text-muted-foreground">Monthly limit {money(budget.limit, { decimals: false })}</p>
          </div>
        </div>
        <div className="flex items-center">
          <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Edit ${label} budget`}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onDelete} aria-label={`Delete ${label} budget`} className="hover:bg-destructive-soft hover:text-destructive">
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="tabular font-mono text-xl font-semibold">{money(spent)}</p>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>
        <ProgressBar value={ratio} tone={meta.bar} label={`${label}: ${formatPercent(ratio)} of budget used`} />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{formatPercent(ratio)} used</span>
          <span className="tabular font-mono font-semibold text-foreground">
            {remaining >= 0 ? `${money(remaining)} left` : `${money(-remaining)} over`}
          </span>
        </div>
      </div>
    </Card>
  )
}
