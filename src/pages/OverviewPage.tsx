import { USE_MOCK_API } from '@/services/apiClient'
import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, PiggyBank, Plus, Scale, Sparkles, Target, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import type { CategoryId } from '@/types/finance'
import { useFinance } from '@/hooks/FinanceProvider'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { DataGate } from '@/components/common/DataGate'
import { Card, CardBody, CardHeader } from '@/components/common/Card'
import { ButtonLink } from '@/components/common/Button'
import { ProgressBar } from '@/components/common/ProgressBar'
import { EmptyState } from '@/components/common/States'
import { StatCard } from '@/components/dashboard/StatCard'
import { CashFlowHero } from '@/components/dashboard/CashFlowHero'
import { ObservationList } from '@/components/dashboard/ObservationList'
import { IncomeExpenseChart } from '@/components/charts/IncomeExpenseChart'
import { CategoryDonut } from '@/components/charts/CategoryDonut'
import { TransactionList } from '@/components/transactions/TransactionList'
import { TransactionFormModal } from '@/components/transactions/TransactionFormModal'
import { GoalProgressRow } from '@/components/goals/GoalCard'
import { budgetStatus, categoryTotals, monthlySeries, previousMonthKey, summarizeMonth } from '@/utils/finance'
import { buildObservations } from '@/utils/observations'
import { formatMonth, formatPercent } from '@/utils/format'
import { sumMoney } from '@/utils/money'

const ESSENTIALS: CategoryId[] = ['housing', 'groceries', 'utilities', 'transport', 'health']

function change(current: number, previous: number, higherIsGood: boolean, prevLabel: string) {
  if (!previous) return undefined
  const diff = (current - previous) / previous
  const direction = Math.abs(diff) < 0.005 ? 'flat' : diff > 0 ? 'up' : 'down'
  return {
    text: `${formatPercent(Math.abs(diff))} ${direction === 'up' ? 'higher' : direction === 'down' ? 'lower' : 'same'} than ${prevLabel}`,
    direction,
    favorable: direction === 'flat' ? undefined : (direction === 'up') === higherIsGood,
  } as const
}

export default function OverviewPage() {
  return (
    <DataGate>
      <Overview />
    </DataGate>
  )
}

function Overview() {
  const { transactions, budgets, goals, currentMonth } = useFinance()
  const { money } = usePreferences()
  const [adding, setAdding] = useState(false)

  const data = useMemo(() => {
    const recentMonths = [currentMonth]

    for (let i = 0; i < 5; i += 1) {
      recentMonths.unshift(previousMonthKey(recentMonths[0]!))
    }

    const summary = summarizeMonth(transactions, currentMonth)
    const prevKey = previousMonthKey(currentMonth)
    const previous = summarizeMonth(transactions, prevKey)
    const totals = categoryTotals(transactions, currentMonth)
    const essentials = sumMoney(totals.filter((t) => ESSENTIALS.includes(t.category)).map((t) => t.amount))
    const budgetLimit = sumMoney(budgets.map((b) => b.limit))
    const budgetSpent = sumMoney(budgets.map((b) => budgetStatus(b, transactions, currentMonth).spent))
    return {
      summary,
      previous,
      prevLabel: formatMonth(prevKey, 'long'),
      totals,
      essentials,
      series: monthlySeries(transactions, USE_MOCK_API ? undefined : recentMonths),
      observations: buildObservations(transactions, budgets, currentMonth, money).slice(0, 3),
      budgetLimit,
      budgetSpent,
    }
  }, [transactions, budgets, currentMonth, money])

  const { summary, previous, prevLabel } = data
  const savedTotal = sumMoney(goals.map((g) => g.savedAmount))
  const targetTotal = sumMoney(goals.map((g) => g.targetAmount))
  const budgetRatio = data.budgetLimit ? data.budgetSpent / data.budgetLimit : 0

  return (
    <div className="flex flex-col gap-6 animate-rise">
      <CashFlowHero summary={summary} essentials={data.essentials} onAddTransaction={() => setAdding(true)} />

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Income this month"
          value={money(summary.income)}
          icon={<ArrowDownLeft />}
          change={change(summary.income, previous.income, true, prevLabel)}
          explanation="All money received this month: salary, freelance and gifts."
        />
        <StatCard
          label="Spending this month"
          value={money(summary.expenses)}
          icon={<ArrowUpRight />}
          change={change(summary.expenses, previous.expenses, false, prevLabel)}
          explanation="Every expense recorded this month, including rent and bills."
        />
        <StatCard
          label="Net cash flow"
          value={money(summary.net)}
          icon={<Scale />}
          explanation="Income minus spending. A positive number means money was left over."
        />
        <StatCard
          label="Budget used"
          value={formatPercent(budgetRatio)}
          icon={<Wallet />}
          explanation={`${money(data.budgetSpent, { decimals: false })} spent of ${money(data.budgetLimit, { decimals: false })} across budgeted categories.`}
        >
          <ProgressBar value={budgetRatio} size="sm" tone={budgetRatio > 1 ? 'destructive' : budgetRatio > 0.85 ? 'warning' : 'primary'} label={`${formatPercent(budgetRatio)} of total budget used`} />
        </StatCard>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Income vs. spending" description={USE_MOCK_API ? "Sample data" : "Last six calendar months"} />
          <CardBody>
            <IncomeExpenseChart data={data.series} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Where money went" description={`${formatMonth(currentMonth, 'long')} by category`} />
          <CardBody>
            {data.totals.length ? (
              <CategoryDonut totals={data.totals} />
            ) : (
              <EmptyState icon={<Wallet />} title="No spending yet" description="Expenses for this month will appear here." />
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Recent transactions"
            action={
              <Link to="/transactions" className="flex items-center gap-1 text-sm font-semibold text-primary-strong hover:underline">
                View all <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            }
          />
          <CardBody className="pt-0">
            {transactions.length ? (
              <TransactionList transactions={transactions.slice(0, 6)} dense />
            ) : (
              <EmptyState icon={<Plus />} title="No transactions yet" description="Add your first transaction to get started." />
            )}
          </CardBody>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader
              title="Savings goals"
              description={targetTotal ? `${money(savedTotal, { decimals: false })} saved of ${money(targetTotal, { decimals: false })}` : undefined}
              action={
                <Link to="/goals" className="text-sm font-semibold text-primary-strong hover:underline">
                  Manage
                </Link>
              }
            />
            <CardBody className="pt-0">
              {goals.length ? (
                <ul className="flex flex-col">
                  {goals.slice(0, 3).map((g) => (
                    <GoalProgressRow key={g.id} goal={g} />
                  ))}
                </ul>
              ) : (
                <EmptyState icon={<Target />} title="No goals yet" description="Set a savings goal to track progress." />
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Quick actions" />
            <CardBody className="grid grid-cols-2 gap-2 pt-0">
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex flex-col items-start gap-2 rounded-xl border border-border p-3 text-left text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Plus className="size-4 text-primary-strong" aria-hidden="true" />
                Add transaction
              </button>
              {[
                { to: '/budgets', label: 'Set a budget', icon: Wallet },
                { to: '/goals', label: 'Add to a goal', icon: PiggyBank },
                { to: '/mentor', label: 'Ask the mentor', icon: Sparkles },
              ].map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="flex flex-col items-start gap-2 rounded-xl border border-border p-3 text-sm font-semibold transition-colors hover:bg-muted"
                >
                  <Icon className="size-4 text-primary-strong" aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Observations"
          description="Plain-language notes based on your recorded transactions — not financial advice."
          action={
            <ButtonLink to="/insights" variant="secondary" size="sm">
              All insights
            </ButtonLink>
          }
        />
        <CardBody className="pt-0">
          <ObservationList observations={data.observations} />
        </CardBody>
      </Card>

      <TransactionFormModal open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}
