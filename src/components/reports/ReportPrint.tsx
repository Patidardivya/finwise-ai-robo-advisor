import { createPortal } from 'react-dom'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { getCategory } from '@/data/categories'
import { formatDate, formatMonth, formatPercent } from '@/utils/format'
import type { buildFinancialReport } from '@/utils/reports'
import './reportPrint.css'

type FinancialReport = ReturnType<typeof buildFinancialReport>

export function ReportPrint({
  report,
}: {
  report: FinancialReport
}) {
  const { money, baseMoney, currencyNotice } = usePreferences()

  function amount(value: number) {
    const original = baseMoney(value)
    const displayed = money(value)

    return (
      <>
        <span>{original}</span>

        {displayed !== original && (
          <small>Approx. {displayed}</small>
        )}
      </>
    )
  }

  function savingsRate(value: number | null) {
    return value === null
      ? 'Unavailable'
      : formatPercent(value, 1)
  }

  return createPortal(
    <article className="finwise-print-report">
      <header className="print-report-heading">
        <p className="print-report-brand">FINWISE AI</p>

        <h1>Financial Report</h1>

        <p>
          {formatDate(report.range.startDate, 'long')}
          {' - '}
          {formatDate(report.range.endDate, 'long')}
        </p>

        <p>
          {report.summary.transactionCount} recorded transactions
        </p>
      </header>

      <section>
        <h2>Financial summary</h2>

        <table>
          <tbody>
            <tr>
              <th scope="row">Total income</th>
              <td>{amount(report.summary.income)}</td>
            </tr>

            <tr>
              <th scope="row">Total expenses</th>
              <td>{amount(report.summary.expenses)}</td>
            </tr>

            <tr>
              <th scope="row">Net savings</th>
              <td>{amount(report.summary.net)}</td>
            </tr>

            <tr>
              <th scope="row">Savings rate</th>
              <td>{savingsRate(report.summary.savingsRate)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2>Spending by category</h2>

        {report.categories.length === 0 ? (
          <p>No expenses recorded in this period.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col">Amount</th>
                <th scope="col">Share</th>
              </tr>
            </thead>

            <tbody>
              {report.categories.map((category) => (
                <tr key={category.category}>
                  <th scope="row">
                    {getCategory(category.category).label}
                  </th>

                  <td>{amount(category.amount)}</td>

                  <td>{formatPercent(category.share, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2>Monthly financial breakdown</h2>

        <table>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Income</th>
              <th scope="col">Expenses</th>
              <th scope="col">Net</th>
              <th scope="col">Savings rate</th>
            </tr>
          </thead>

          <tbody>
            {report.monthly.map((row) => (
              <tr key={row.month}>
                <th scope="row">
                  {formatMonth(row.month, 'long')}
                </th>

                {row.hasRecords ? (
                  <>
                    <td>{amount(row.income)}</td>
                    <td>{amount(row.expenses)}</td>
                    <td>{amount(row.net)}</td>

                    <td>{savingsRate(row.savingsRate)}</td>
                  </>
                ) : (
                  <td colSpan={4}>No recorded transactions</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <footer>
        <p>
          All original monetary values are recorded in INR.
          Net savings equals income minus expenses.
        </p>

        <p>
          Savings rate is unavailable when no income is recorded.
          Reports reflect recorded transactions only.
        </p>

        {currencyNotice && <p>{currencyNotice}</p>}

        <p>
          For personal financial tracking and general education.
        </p>
      </footer>
    </article>,
    document.body,
  )
}
