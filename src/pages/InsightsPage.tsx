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
import { categoryTotals, listMonths, monthlySeries } from '@/utils/finance'
import { buildObservations } from '@/utils/observations'
import { formatMonth, formatPercent } from '@/utils/format'
import { cn } from '@/utils/cn'
import { compareMonthlyCategories, summarizeRecordedPeriod, recordedWeekdayPattern } from '@/utils/analytics'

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
  const selected = months.includes(month) ? month : (months[months.length - 1] ?? currentMonth)
  const comparison = useMemo(
    () => compareMonthlyCategories(transactions, selected),
    [transactions, selected],
  )

  const prev = comparison.previousMonth

  const max = Math.max(
    1,
    ...comparison.rows.flatMap((c) => [
      c.now ?? 0,
      c.before ?? 0,
    ]),
  )

  const period = useMemo(
    () => summarizeRecordedPeriod(transactions),
    [transactions],
  )

  const series = useMemo(
    () => monthlySeries(transactions).map((entry) => ({
      ...entry,
      label: formatMonth(entry.month, 'long'),
    })),
    [transactions],
  )
  const weekday = useMemo(() => recordedWeekdayPattern(transactions, months), [transactions, months])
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
                  {(months.length ? [...months].reverse() : [selected])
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
            {!comparison.hasPreviousRecords && comparison.hasCurrentRecords && (
              <p className="mb-4 text-sm text-muted-foreground">
                No transactions were recorded in the previous month.
                A spending change cannot be calculated yet.
              </p>
            )}

            {comparison.rows.length === 0 && (
              <p className="py-6 text-sm text-muted-foreground">
                No expense records are available for this comparison.
              </p>
            )}

            <ul className="flex flex-col gap-4">
              {comparison.rows.map((c) => (
                <li key={c.category} className="flex items-start gap-3">
                  <CategoryIcon category={c.category} size="sm" />

                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <span className="font-semibold text-sm">
                      {getCategory(c.category).label}
                    </span>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-muted-foreground">
                          Selected month
                        </p>
                        <p className="font-mono font-semibold">
                          {c.now === null ? 'No records' : money(c.now)}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Previous month
                        </p>
                        <p className="font-mono">
                          {c.before === null ? 'No records' : money(c.before)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1" aria-hidden="true">
                      {c.now !== null && (
                        <span
                          className="h-2 rounded-full bg-primary"
                          style={{ width: `${(c.now / max) * 100}%` }}
                        />
                      )}

                      {c.before !== null && (
                        <span
                          className="h-1 rounded-full bg-muted-foreground/30"
                          style={{ width: `${(c.before / max) * 100}%` }}
                        />
                      )}
                    </div>

                    <p className={cn(
                      'text-xs',
                      c.difference === null || c.difference === 0
                        ? 'text-muted-foreground'
                        : c.difference > 0
                          ? 'text-warning'
                          : 'text-primary-strong',
                    )}>
                      {c.difference === null
                        ? 'Comparison unavailable'
                        : c.difference === 0
                          ? 'No change in recorded spending'
                          : `${money(c.difference, { signed: true })} ${
                              c.difference > 0 ? 'increase' : 'decrease'
                            }${
                              c.changeRate === null
                                ? ' (no prior category spending recorded)'
                                : ` (${formatPercent(Math.abs(c.changeRate), 2)})`
                            }`}
                    </p>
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
        <CardHeader title="Income, spending and net over time" description="Monthly totals from your recorded transactions" />
        <CardBody>
          {series.length < 2 ? (
            <p className="py-6 text-sm text-muted-foreground">
              {series.length === 0
                ? 'No monthly transaction records are available.'
                : 'Record another month to see a financial trend.'}
            </p>
          ) : (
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
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Overall recorded savings rate:{' '}
            <strong className="text-foreground">
              {period.savingsRate === null ? 'Unavailable' : formatPercent(period.savingsRate, 1)}
            </strong>{' '}
            {period.savingsRate === null ? '(No income recorded.)' : '(Total net divided by total recorded income.)'}
          </p>

          {series.length > 0 && (
            <details className="mt-4 rounded-lg border border-border p-3" open={series.length === 1}>
              <summary className="cursor-pointer text-sm font-semibold text-primary-strong">
                View monthly figures
              </summary>

              <p className="mt-2 text-xs text-muted-foreground">
                Only months with recorded transactions are shown.
                Chart spacing represents recorded months rather than elapsed time.
              </p>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">
                    Recorded monthly financial totals
                  </caption>
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th scope="col" className="p-2 text-left">Month</th>
                      <th scope="col" className="p-2 text-right">Income</th>
                      <th scope="col" className="p-2 text-right">Expenses</th>
                      <th scope="col" className="p-2 text-right">Net</th>
                      <th scope="col" className="p-2 text-right">Savings rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {series.map((row) => (
                      <tr key={row.month} className="border-b border-border">
                        <th scope="row" className="p-2 text-left font-medium whitespace-nowrap">
                          {row.label}
                        </th>
                        <td className="p-2 text-right font-mono">{money(row.income)}</td>
                        <td className="p-2 text-right font-mono">{money(row.expenses)}</td>
                        <td className="p-2 text-right font-mono">{money(row.net)}</td>
                        <td className="p-2 text-right">
                          {row.savingsRate === null
                            ? 'Unavailable'
                            : formatPercent(row.savingsRate, 1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Spending by weekday" description="Average per recorded expense day, excluding housing" />
          <CardBody>
            {weekday.rows.every((row) => row.average === null) ? (
              <p className="py-6 text-sm text-muted-foreground">
                No non-housing expense records are available.
              </p>
            ) : (
              <WeekdayChart data={weekday.rows} />
            )}
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Non-housing spending divided by the number of days with recorded expenses across all recorded months. Dates without records are excluded.
            </p>

            <details className="mt-4 rounded-lg border border-border p-3">
              <summary className="cursor-pointer text-sm font-semibold text-primary-strong">
                View weekday figures
              </summary>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">
                    Recorded non-housing expenses by weekday
                  </caption>
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th scope="col" className="p-2 text-left">Day</th>
                      <th scope="col" className="p-2 text-right">Recorded days</th>
                      <th scope="col" className="p-2 text-right">Average</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weekday.rows.map((row) => (
                      <tr key={row.day} className="border-b border-border">
                        <th scope="row" className="p-2 text-left font-medium">
                          {row.day}
                        </th>
                        <td className="p-2 text-right">{row.recordedDays}</td>
                        <td className="p-2 text-right font-mono">
                          {row.average === null
                            ? 'Unavailable'
                            : money(row.average)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Category share" description={`All ${months.length} months combined`} />
          <CardBody>
            {sixMonthTotals.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                No expense records are available.
              </p>
            ) : (
              <CategoryDonut totals={sixMonthTotals} />
            )}
          </CardBody>
        </Card>
      </div>
    </>
  )
}
