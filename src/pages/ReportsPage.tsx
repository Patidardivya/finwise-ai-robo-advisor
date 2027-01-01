import { useMemo, useState } from 'react'
import { useFinance } from '@/hooks/FinanceProvider'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { DataGate } from '@/components/common/DataGate'
import { Button } from '@/components/common/Button'
import { Download, Printer } from 'lucide-react'
import { ReportPrint } from '@/components/reports/ReportPrint'
import { serializeTransactionReportCsv, downloadReportCsv } from '@/utils/reportCsv'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardHeader, CardBody } from '@/components/common/Card'
import { Field, Input, Select } from '@/components/common/FormField'
import { CategoryIcon } from '@/components/common/CategoryIcon'
import { TrendChart } from '@/components/charts/TrendChart'
import { getCategory } from '@/data/categories'
import { formatDate, formatMonth, formatPercent } from '@/utils/format'
import {
  buildFinancialReport,
  getReportRange,
  validateReportRange,
  type ReportPreset,
  type ReportRange,
} from '@/utils/reports'

type Period = ReportPreset | 'custom'

export default function ReportsPage() {
  return (
    <div className="flex flex-col gap-6 animate-rise">
      <PageHeader
        title="Financial Reports"
        description="Review your recorded income, expenses and savings across any selected period."
      />

      <DataGate>
        <ReportsBody />
      </DataGate>
    </div>
  )
}

function ReportsBody() {
  const { transactions } = useFinance()
  const { money } = usePreferences()

  const [period, setPeriod] = useState<Period>('month')
  const [exportError, setExportError] = useState<string | null>(null)

  const [range, setRange] = useState<ReportRange>(
    () => getReportRange('month'),
  )

  function changePeriod(value: Period) {
    setPeriod(value)

    if (value !== 'custom') {
      setRange(getReportRange(value))
    }
  }

  const result = useMemo(() => {
    try {
      validateReportRange(range)

      const monthCount =
        (Number(range.endDate.slice(0, 4)) -
          Number(range.startDate.slice(0, 4))) * 12 +
        Number(range.endDate.slice(5, 7)) -
        Number(range.startDate.slice(5, 7)) + 1

      if (monthCount > 120) {
        return {
          report: null,
          error: 'Select a range of up to 120 calendar months.',
        }
      }

      return {
        report: buildFinancialReport(transactions, range),
        error: null,
      }
    } catch (error) {
      return {
        report: null,
        error: error instanceof Error
          ? error.message
          : 'Unable to generate the report.',
      }
    }
  }, [transactions, range])

  const report = result.report

  function exportCsv() {
    if (!report?.hasRecords) return

    setExportError(null)

    try {
      const csv = serializeTransactionReportCsv(
        report.transactions,
      )

      const filename =
        `finwise-transactions-${report.range.startDate}-to-${report.range.endDate}-INR.csv`

      downloadReportCsv(csv, filename)
    } catch {
      setExportError(
        'Unable to export transactions. Please try again.',
      )
    }
  }


  const chartData = useMemo(
    () => report?.monthly.map((row) => ({
      label: formatMonth(row.month, 'long'),
      income: row.hasRecords ? row.income : null,
      expenses: row.hasRecords ? row.expenses : null,
      net: row.hasRecords ? row.net : null,
    })) ?? [],
    [report],
  )

  return (
    <>
      <Card>
        <CardHeader title="Report period" />

        <CardBody className="gap-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={!report?.hasRecords}
              onClick={exportCsv}
            >
              <Download aria-hidden="true" />
              Export CSV
            </Button>

            <Button
              variant="secondary"
              disabled={!report?.hasRecords}
              onClick={() => window.print()}
            >
              <Printer aria-hidden="true" />
              Print / Save as PDF
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Period">
              <Select
                value={period}
                onChange={(event) =>
                  changePeriod(event.target.value as Period)
                }
              >
                <option value="month">This month to date</option>
                <option value="quarter">This quarter to date</option>
                <option value="year">This year to date</option>
                <option value="custom">Custom date range</option>
              </Select>
            </Field>

            {period === 'custom' && (
              <>
                <Field label="Start date">
                  <Input
                    type="date"
                    value={range.startDate}
                    onChange={(event) =>
                      setRange((current) => ({
                        ...current,
                        startDate: event.target.value,
                      }))
                    }
                  />
                </Field>

                <Field label="End date">
                  <Input
                    type="date"
                    value={range.endDate}
                    onChange={(event) =>
                      setRange((current) => ({
                        ...current,
                        endDate: event.target.value,
                      }))
                    }
                  />
                </Field>
              </>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            CSV exports contain original INR transaction amounts.
          </p>

          {exportError && (
            <p role="alert" className="text-sm text-destructive">
              {exportError}
            </p>
          )}

          {result.error && (
            <p role="alert" className="text-sm text-destructive">
              {result.error}
            </p>
          )}

          {report && (
            <p className="text-sm text-muted-foreground">
              {formatDate(range.startDate, 'long')}
              {' - '}
              {formatDate(range.endDate, 'long')}
              {' | '}
              {report.summary.transactionCount} recorded transactions
            </p>
          )}
        </CardBody>
      </Card>

      {report && !report.hasRecords && (
        <Card>
          <CardBody className="gap-2">
            <h2 className="font-semibold">No transactions recorded</h2>
            <p className="text-sm text-muted-foreground">
              Select another date range or add transactions
              to generate a financial report.
            </p>
          </CardBody>
        </Card>
      )}

      {report?.hasRecords && <ReportPrint report={report} />}

      {report?.hasRecords && (
        <div className="flex flex-col gap-6" id="financial-report">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: 'Total income',
                value: money(report.summary.income),
                color: 'text-primary-strong',
              },
              {
                label: 'Total expenses',
                value: money(report.summary.expenses),
                color: 'text-warning',
              },
              {
                label: 'Net savings',
                value: money(report.summary.net),
                color: report.summary.net < 0
                  ? 'text-destructive'
                  : 'text-primary-strong',
              },
              {
                label: 'Savings rate',
                value: report.summary.savingsRate === null
                  ? 'Unavailable'
                  : formatPercent(report.summary.savingsRate, 1),
                color: 'text-foreground',
              },
            ].map((item) => (
              <Card key={item.label}>
                <CardBody className="gap-2">
                  <p className="text-sm text-muted-foreground">
                    {item.label}
                  </p>

                  <p className={`break-words font-mono text-2xl font-bold ${item.color}`}>
                    {item.value}
                  </p>
                </CardBody>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader
              title="Monthly financial trends"
              description="Income, expenses and net savings within the selected dates."
            />

            <CardBody>
              {report.monthly.filter((row) => row.hasRecords).length >= 2 ? (
                <TrendChart
                  data={chartData}
                  xKey="label"
                  ariaLabel="Monthly income, expenses and net savings"
                  series={[
                    { key: 'income', label: 'Income', color: 'var(--chart-1)' },
                    { key: 'expenses', label: 'Expenses', color: 'var(--chart-2)' },
                    { key: 'net', label: 'Net savings', color: 'var(--chart-3)' },
                  ]}
                />
              ) : (
                <p className="py-4 text-sm text-muted-foreground">
                  Records from at least two months are needed to show a trend.
                </p>
              )}

              <p className="mt-3 text-xs text-muted-foreground">
                Months without recorded transactions are not plotted as zero.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Spending by category"
              description="Share of total recorded expenses."
            />

            <CardBody className="gap-4">
              {report.categories.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No expenses recorded in this period.
                </p>
              )}

              {report.categories.map((category) => (
                <div key={category.category} className="flex items-center gap-3">
                  <CategoryIcon category={category.category} size="sm" />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-medium">
                        {getCategory(category.category).label}
                      </span>

                      <span className="font-mono">
                        {money(category.amount)}
                        {' ('}
                        {formatPercent(category.share, 1)})
                      </span>
                    </div>

                    <div
                      className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${category.share * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Monthly breakdown"
              description="Detailed totals for each month within the report period."
            />

            <CardBody>
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-sm">
                  <caption className="sr-only">
                    Monthly financial report
                  </caption>

                  <thead className="text-left text-muted-foreground">
                    <tr className="border-b border-border">
                      <th scope="col" className="p-3">Month</th>
                      <th scope="col" className="p-3 text-right">Income</th>
                      <th scope="col" className="p-3 text-right">Expenses</th>
                      <th scope="col" className="p-3 text-right">Net savings</th>
                      <th scope="col" className="p-3 text-right">Savings rate</th>
                    </tr>
                  </thead>

                  <tbody>
                    {report.monthly.map((row) => (
                      <tr key={row.month} className="border-b border-border">
                        <th scope="row" className="p-3 text-left font-medium">
                          {formatMonth(row.month, 'long')}
                        </th>

                        {row.hasRecords ? (
                          <>
                            <td className="p-3 text-right font-mono">
                              {money(row.income)}
                            </td>

                            <td className="p-3 text-right font-mono">
                              {money(row.expenses)}
                            </td>

                            <td className="p-3 text-right font-mono">
                              {money(row.net)}
                            </td>

                            <td className="p-3 text-right">
                              {row.savingsRate === null
                                ? 'Unavailable'
                                : formatPercent(row.savingsRate, 1)}
                            </td>
                          </>
                        ) : (
                          <td colSpan={4} className="p-3 text-center text-muted-foreground">
                            No records
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  )
}
