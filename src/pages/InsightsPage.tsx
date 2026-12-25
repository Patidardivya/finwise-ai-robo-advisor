import { useMemo, useState } from 'react'
import { useFinance } from '@/hooks/FinanceProvider'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { getCategory } from '@/data/categories'
import { DataGate } from '@/components/common/DataGate'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardBody, CardHeader } from '@/components/common/Card'
import { Select } from '@/components/common/FormField'
import { CategoryIcon } from '@/components/common/CategoryIcon'
import { ObservationList } from '@/components/dashboard/ObservationList'
import { TrendChart } from '@/components/charts/TrendChart'
import { CategoryDonut } from '@/components/charts/CategoryDonut'
import { WeekdayChart } from '@/components/charts/WeekdayChart'
import { categoryTotals, listMonths, monthlySeries, previousMonthKey, weekdayPattern } from '@/utils/finance'
import { buildObservations } from '@/utils/observations'
import { formatMonth, formatPercent } from '@/utils/format'
import { cn } from '@/utils/cn'
import { subtractMoney, sumMoney } from '@/utils/money'

export default function InsightsPage() {
  return (
    <div className="flex flex-col gap-6 animate-rise">
      <PageHeader title="Spending Insights" description="Patterns in your recorded transactions, with the method behind every number." />
      <DataGate>
        <InsightsBody />
      </DataGate>
    </div>
  )
}

function InsightsBody() {
  const { transactions, budgets, currentMonth } = useFinance()
  const { money } = usePreferences()
  const months = useMemo(() => listMonths(transactions), [transactions])
  const [month, setMonth] = useState(currentMonth)
  const selected = months.includes(month) ? month : currentMonth
  const prev = previousMonthKey(selected)

  const comparison = useMemo(() => {
    const current = categoryTotals(transactions, selected)
    const previous = new Map(categoryTotals(transactions, prev).map((c) => [c.category, c.amount]))
    const ids = new Set([...current.map((c) => c.category), ...previous.keys()])
    return Array.from(ids)
      .map((category) => {
        const now = current.find((c) => c.category === category)?.amount ?? 0
        const before = previous.get(category) ?? 0
        return { category, now, before, diff: subtractMoney(now, before) }
      })
      .sort((a, b) => b.now - a.now)
  }, [transactions, selected, prev])

  const max = Math.max(1, ...comparison.flatMap((c) => [c.now, c.before]))
  const series = useMemo(() => monthlySeries(transactions), [transactions])
  const weekday = useMemo(() => weekdayPattern(transactions, months), [transactions, months])
  const sixMonthTotals = useMemo(() => categoryTotals(transactions), [transactions])
  const observations = useMemo(() => buildObservations(transactions, budgets, selected, money), [transactions, budgets, selected, money])

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader
            title="Month-over-month by category"
            description={`${formatMonth(selected, 'long')} compared with ${formatMonth(prev, 'long')}`}
            action={
              <label className="flex items-center gap-2">
                <span className="sr-only">Month</span>
                <Select value={selected} onChange={(e) => setMonth(e.target.value)} className="h-9 w-36">
                  {months
                    .slice(1)
                    .reverse()
                    .map((m) => (
                      <option key={m} value={m}>
                        {formatMonth(m, 'long')}
                      </option>
                    ))}
                </Select>
              </label>
            }
          />
          <CardBody className="pt-0">
            <ul className="flex flex-col gap-4">
              {comparison.map((c) => (
                <li key={c.category} className="flex items-center gap-3">
                  <CategoryIcon category={c.category} size="sm" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-semibold">{getCategory(c.category).label}</span>
                      <span className="tabular shrink-0 font-mono text-xs">
                        <span className="font-semibold">{money(c.now, { decimals: false })}</span>
                        <span
                          className={cn(
                            'ml-2',
                            Math.abs(c.diff) < 1 ? 'text-muted-foreground' : c.diff > 0 ? 'text-warning' : 'text-primary-strong',
                          )}
                        >
                          {Math.abs(c.diff) < 1 ? 'no change' : `${c.diff > 0 ? '+' : '−'}${money(Math.abs(c.diff), { decimals: false })}`}
                        </span>
                      </span>
                    </div>
                    <div className="flex flex-col gap-1" aria-hidden="true">
                      <span className="h-2 rounded-full bg-primary" style={{ width: `${(c.now / max) * 100}%` }} />
                      <span className="h-1 rounded-full bg-muted-foreground/30" style={{ width: `${(c.before / max) * 100}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex gap-5 border-t border-border pt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <span className="h-2 w-4 rounded-full bg-primary" aria-hidden="true" /> {formatMonth(selected)}
              </span>
              <span className="flex items-center gap-2">
                <span className="h-1 w-4 rounded-full bg-muted-foreground/30" aria-hidden="true" /> {formatMonth(prev)}
              </span>
            </div>
          </CardBody>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Observations" description={`Based on ${formatMonth(selected, 'long')}`} />
          <CardBody className="pt-0">
            <ObservationList observations={observations} />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Income, spending and net over time" description="Monthly totals across all sample data" />
        <CardBody>
          <TrendChart
            data={series}
            xKey="label"
            ariaLabel="Line chart of monthly income, spending and net cash flow"
            series={[
              { key: 'income', label: 'Income', color: 'var(--chart-1)' },
              { key: 'expenses', label: 'Spending', color: 'var(--chart-2)' },
              { key: 'net', label: 'Net', color: 'var(--chart-3)' },
            ]}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            Average savings rate across the period:{' '}
            <strong className="text-foreground">
              {formatPercent(sumMoney(series.map((m) => m.net)) / Math.max(1, sumMoney(series.map((m) => m.income))))}
            </strong>{' '}
            (total net ÷ total income).
          </p>
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Spending by weekday" description="Average per weekday, excluding rent" />
          <CardBody>
            <WeekdayChart data={weekday} />
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Total non-housing spending on each weekday ÷ approximate number of weeks in the period. Weekends are highlighted.
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Category share" description={`All ${months.length} months combined`} />
          <CardBody>
            <CategoryDonut totals={sixMonthTotals} />
          </CardBody>
        </Card>
      </div>
    </>
  )
}
