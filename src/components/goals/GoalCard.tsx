import { CalendarDays, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react'
import type { SavingsGoal } from '@/types/finance'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { projectGoal } from '@/utils/finance'
import { formatDate, formatPercent, todayISO } from '@/utils/format'
import { Card } from '@/components/common/Card'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { ProgressBar } from '@/components/common/ProgressBar'

interface GoalCardProps {
  goal: SavingsGoal
  onContribute: () => void
  onEdit: () => void
  onDelete: () => void
}

export function GoalCard({ goal, onContribute, onEdit, onDelete }: GoalCardProps) {
  const { money } = usePreferences()
  const p = projectGoal(goal, todayISO())

  return (
    <Card className="gap-5 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="truncate text-base font-bold">{goal.name}</h3>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            Target date {formatDate(goal.targetDate, 'long')}
          </p>
        </div>
        {p.isComplete ? (
          <Badge tone="primary">Reached</Badge>
        ) : p.isPastDue ? (
          <Badge tone="warning">Date passed</Badge>
        ) : (
          <Badge>{p.monthsLeft} mo left</Badge>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="tabular font-mono text-xl font-semibold">
            {money(goal.savedAmount, { decimals: false })}
            <span className="text-sm font-medium text-muted-foreground"> / {money(goal.targetAmount, { decimals: false })}</span>
          </p>
          <span className="text-sm font-bold text-primary-strong">{formatPercent(p.progress)}</span>
        </div>
        <ProgressBar value={p.progress} label={`${goal.name}: ${formatPercent(p.progress)} saved`} />
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-muted/60 p-3 text-sm">
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">Remaining</dt>
          <dd className="tabular font-mono font-semibold">{money(p.remaining)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">Needed per month</dt>
          <dd className="tabular font-mono font-semibold">
            {p.monthlyNeeded === null ? '—' : money(p.monthlyNeeded)}
          </dd>
        </div>
        <p className="col-span-2 border-t border-border pt-2 text-xs leading-relaxed text-muted-foreground">
          {p.isComplete
            ? 'You’ve saved the full target amount.'
            : p.isPastDue
              ? 'The target date has passed. Edit the goal to choose a new date.'
              : `${money(p.remaining)} remaining ÷ ${p.monthsLeft} month${p.monthsLeft === 1 ? '' : 's'} until the target date.`}
        </p>
      </dl>

      {goal.contributions.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-muted-foreground">Recent contributions</p>
          <ul className="flex flex-col gap-1.5">
            {goal.contributions.slice(0, 3).map((c) => (
              <li key={c.id} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <PiggyBank className="size-3.5" aria-hidden="true" />
                  {formatDate(c.date, 'long')}
                </span>
                <span className="tabular font-mono font-semibold text-primary-strong">+{money(c.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto flex items-center gap-2">
        <Button onClick={onContribute} className="flex-1" disabled={p.isComplete}>
          <Plus aria-hidden="true" />
          Add contribution
        </Button>
        <Button variant="secondary" size="icon" onClick={onEdit} aria-label={`Edit ${goal.name}`}>
          <Pencil />
        </Button>
        <Button variant="secondary" size="icon" onClick={onDelete} aria-label={`Delete ${goal.name}`} className="hover:bg-destructive-soft hover:text-destructive">
          <Trash2 />
        </Button>
      </div>
    </Card>
  )
}

/** Compact version used on the dashboard. */
export function GoalProgressRow({ goal }: { goal: SavingsGoal }) {
  const { money } = usePreferences()
  const p = projectGoal(goal, todayISO())
  return (
    <li className="flex flex-col gap-2 border-b border-border py-3 first:pt-0 last:border-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-sm font-semibold">{goal.name}</span>
        <span className="tabular shrink-0 font-mono text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{money(goal.savedAmount, { decimals: false })}</span> of{' '}
          {money(goal.targetAmount, { decimals: false })}
        </span>
      </div>
      <ProgressBar value={p.progress} size="sm" label={`${goal.name}: ${formatPercent(p.progress)} saved`} />
      <span className="text-xs text-muted-foreground">
        {p.isComplete
          ? 'Target reached'
          : p.monthlyNeeded === null
            ? 'Target date passed'
            : `${formatPercent(p.progress)} saved · ${money(p.monthlyNeeded, { decimals: false })}/mo to reach it on time`}
      </span>
    </li>
  )
}
