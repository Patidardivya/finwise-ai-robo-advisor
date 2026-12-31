import { getCategory } from '../data/categories'
import type { Budget, Observation, Transaction } from '../types/finance'
import {
  budgetStatus,
  categoryTotals,
  monthKey,
} from './finance'
import {
  compareMonthlyCategories,
  summarizeRecordedPeriod,
  recordedWeekdayPattern,
} from './analytics'
import { formatPercent } from './format'

type Money = (n: number) => string

export function buildObservations(
  transactions: Transaction[],
  budgets: Budget[],
  month: string,
  money: Money,
): Observation[] {
  const observations: Observation[] = []

  const selected = transactions.filter(
    (t) => monthKey(t.date) === month,
  )

  if (selected.length === 0) return observations

  const summary = summarizeRecordedPeriod(selected)

  const comparison = compareMonthlyCategories(
    transactions,
    month,
  )

  const earlier = summarizeRecordedPeriod(
    transactions.filter((t) => monthKey(t.date) < month),
  )

  // Cash-flow and savings observations

  if (summary.savingsRate === null) {
    observations.push({
      id: 'savings-rate',
      title: 'No income recorded for this month',
      detail: `Recorded expenses total ${money(summary.expenses)}. A savings rate requires recorded income.`,
      method: 'Recorded income must be greater than zero.',
      tone: 'neutral',
    })
  } else {
    const history = earlier.savingsRate === null
      ? ''
      : ` Earlier recorded periods had a combined savings rate of ${formatPercent(earlier.savingsRate, 1)}.`

    observations.push({
      id: 'savings-rate',
      title: summary.net < 0
        ? 'Recorded expenses exceed recorded income'
        : `Recorded savings rate: ${formatPercent(summary.savingsRate, 1)}`,
      detail: `Income: ${money(summary.income)}. Expenses: ${money(summary.expenses)}. Net: ${money(summary.net)}.${history}`,
      method: 'Recorded net cash flow divided by recorded income. Historical comparison uses combined totals from earlier months only.',
      tone: summary.net < 0
        ? 'attention'
        : summary.net > 0
          ? 'positive'
          : 'neutral',
    })
  }

  // Budget warnings

  const near = budgets
    .map((b) => budgetStatus(b, transactions, month))
    .filter((b) => b.ratio >= 0.85)
    .sort((a, b) => b.ratio - a.ratio)

  if (near.length > 0) {
    const names = near.slice(0, 2).map(
      (b) => getCategory(b.budget.category).label,
    )

    observations.push({
      id: 'budgets-near',
      title: `${near.length} budget${near.length > 1 ? 's are' : ' is'} near or above the recorded limit`,
      detail: `${names.join(' and ')}${near.length > 2 ? ' and others' : ''}. Review your recorded expenses against your budget limits.`,
      method: 'Recorded category expenses divided by the monthly budget limit. Shown at 85% or more.',
      tone: 'attention',
    })
  }

  // Largest monthly category change

  const changes = comparison.rows
    .flatMap((c) =>
      c.difference === null ||
      c.now === null ||
      c.before === null
        ? []
        : [{
            ...c,
            now: c.now,
            before: c.before,
            difference: c.difference,
          }],
    )
    .sort(
      (a, b) =>
        Math.abs(b.difference) - Math.abs(a.difference),
    )

  const biggest = changes[0]

  if (biggest && Math.abs(biggest.difference) >= 20) {
    observations.push({
      id: 'biggest-change',
      title: `${getCategory(biggest.category).label} spending ${biggest.difference > 0 ? 'increased' : 'decreased'} by ${money(Math.abs(biggest.difference))}`,
      detail: `Recorded spending changed from ${money(biggest.before)} to ${money(biggest.now)} compared with the previous month.`,
      method: 'Largest absolute difference in recorded category spending between consecutive months. Displayed for changes of at least 20 rupees.',
      tone: 'neutral',
    })
  }

  // Largest recorded expense category

  const top = categoryTotals(transactions, month)[0]

  if (top) {
    observations.push({
      id: 'top-category',
      title: `${getCategory(top.category).label} is your largest recorded expense category`,
      detail: `${money(top.amount)}, representing ${formatPercent(top.share, 1)} of recorded monthly expenses.`,
      method: 'Largest category total divided by total recorded expenses for the selected month.',
      tone: 'neutral',
    })
  }

  // Average spending on recorded expense days

  const observedMonths = comparison.hasPreviousRecords
    ? [month, comparison.previousMonth]
    : [month]

  const pattern = recordedWeekdayPattern(
    transactions,
    observedMonths,
  )

  const weekday = pattern.weekday.average
  const weekend = pattern.weekend.average

  if (
    weekday !== null &&
    weekend !== null &&
    weekday > 0 &&
    weekend > 0
  ) {
    const ratio = weekend / weekday

    observations.push({
      id: 'weekend',
      title: ratio > 1.1
        ? 'Recorded expense-day spending is higher on weekends'
        : ratio < 0.9
          ? 'Recorded expense-day spending is higher on weekdays'
          : 'Recorded weekday and weekend expense-day spending is similar',
      detail: `Average non-housing spending: ${money(weekend)} across ${pattern.weekend.recordedDays} recorded weekend expense days, and ${money(weekday)} across ${pattern.weekday.recordedDays} recorded weekday expense days.`,
      method: 'Total recorded non-housing expenses divided by distinct dates with those expenses. Dates without records are excluded.',
      tone: 'neutral',
    })
  }

  return observations
}
