import { useMemo, useState } from 'react'
import { Plus, Wallet } from 'lucide-react'
import type { Budget, CategoryId } from '@/types/finance'
import { getCategory } from '@/data/categories'
import { useFinance } from '@/hooks/FinanceProvider'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { DataGate } from '@/components/common/DataGate'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/common/Card'
import { Button } from '@/components/common/Button'
import { ProgressBar } from '@/components/common/ProgressBar'
import { EmptyState } from '@/components/common/States'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useToast } from '@/components/common/Toast'
import { BudgetCard } from '@/components/budgets/BudgetCard'
import { BudgetFormModal } from '@/components/budgets/BudgetFormModal'
import { budgetStatus, categoryTotals, listMonths } from '@/utils/finance'
import { formatMonth, formatPercent } from '@/utils/format'
import { divideMoney, sumMoney, subtractMoney } from '@/utils/money'

export default function BudgetsPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)

  return (
    <div className="flex flex-col gap-6 animate-rise">
      <PageHeader
        title="Budgets"
        description="Monthly spending plans per category. They’re guides you set — not rules."
        actions={
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Plus aria-hidden="true" />
            New budget
          </Button>
        }
      />
      <DataGate>
        <BudgetsBody
          formOpen={formOpen}
          editing={editing}
          onCloseForm={() => setFormOpen(false)}
          onEdit={(b) => {
            setEditing(b)
            setFormOpen(true)
          }}
          onAdd={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        />
      </DataGate>
    </div>
  )
}

interface BodyProps {
  formOpen: boolean
  editing: Budget | null
  onCloseForm: () => void
  onEdit: (b: Budget) => void
  onAdd: () => void
}

function BudgetsBody({ formOpen, editing, onCloseForm, onEdit, onAdd }: BodyProps) {
  const { transactions, budgets, currentMonth, deleteBudget } = useFinance()
  const { money } = usePreferences()
  const { notify } = useToast()
  const [deleting, setDeleting] = useState<Budget | null>(null)

  const statuses = useMemo(
    () => budgets.map((b) => budgetStatus(b, transactions, currentMonth)).sort((a, b) => b.ratio - a.ratio),
    [budgets, transactions, currentMonth],
  )

  const averages = useMemo(() => {
    const months = listMonths(transactions)
    const sums: Partial<Record<CategoryId, number>> = {}
    for (const m of months) {
      for (const t of categoryTotals(transactions, m)) {
        sums[t.category] = sumMoney([sums[t.category] ?? 0, t.amount])
      }
    }
    for (const key of Object.keys(sums) as CategoryId[]) {
      sums[key] = divideMoney(sums[key] ?? 0, Math.max(1, months.length))
    }
    return sums
  }, [transactions])

  const limit = sumMoney(statuses.map((b) => b.budget.limit))
  const spent = sumMoney(statuses.map((b) => b.spent))
  const ratio = limit ? spent / limit : 0
  const within = statuses.filter((s) => s.state !== 'over').length

  return (
    <>
      {statuses.length ? (
        <>
          <Card className="gap-5 p-5 md:p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-muted-foreground">{formatMonth(currentMonth, 'long')} overview</p>
                <p className="tabular font-mono text-3xl font-semibold tracking-tight">
                  {money(spent, { decimals: false })}
                  <span className="text-base font-medium text-muted-foreground"> of {money(limit, { decimals: false })} planned</span>
                </p>
              </div>
              <dl className="flex gap-8 text-sm">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-muted-foreground">Remaining</dt>
                  <dd className="tabular font-mono font-semibold">{money(Math.max(0, subtractMoney(limit, spent)), { decimals: false })}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-muted-foreground">Within plan</dt>
                  <dd className="font-semibold">
                    {within} of {statuses.length}
                  </dd>
                </div>
              </dl>
            </div>
            <ProgressBar value={ratio} tone={ratio > 1 ? 'destructive' : ratio > 0.85 ? 'warning' : 'primary'} label={`${formatPercent(ratio)} of total budget used`} />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Spent is the sum of this month’s expenses in each budgeted category. “Close to limit” means 85% or more of the limit is used.
            </p>
          </Card>

          <section aria-label="Category budgets" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {statuses.map((s) => (
              <BudgetCard key={s.budget.id} status={s} onEdit={() => onEdit(s.budget)} onDelete={() => setDeleting(s.budget)} />
            ))}
          </section>
        </>
      ) : (
        <Card>
          <EmptyState
            icon={<Wallet />}
            title="No budgets yet"
            description="Create a monthly budget for a category like groceries or dining to see how spending compares."
            action={<Button onClick={onAdd}>Create a budget</Button>}
          />
        </Card>
      )}

      <BudgetFormModal open={formOpen} budget={editing} onClose={onCloseForm} averages={averages} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this budget?"
        description={deleting ? `The ${getCategory(deleting.category).label} budget will be removed. Your transactions stay untouched.` : ''}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await deleteBudget(deleting.id)
          notify('Budget deleted')
          setDeleting(null)
        }}
      />
    </>
  )
}
