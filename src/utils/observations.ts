/**
 * Rule-based observations. These are simple, transparent calculations over the
 * data on screen — not AI findings and not predictions. Each one records the
 * method used so the UI can explain it.
 */
import { getCategory } from '@/data/categories'
import type { Budget, Observation, Transaction } from '@/types/finance'
import { budgetStatus, categoryTotals, monthlySeries, previousMonthKey, summarizeMonth, weekdayPattern } from './finance'
import { formatPercent } from './format'
import { divideMoney, subtractMoney, sumMoney } from './money'

type Money = (n: number) => string

export function buildObservations(
  transactions: Transaction[],
  budgets: Budget[],
  month: string,
  money: Money,
): Observation[] {
  const observations: Observation[] = []
  const current = categoryTotals(transactions, month)
  const prevMonth = previousMonthKey(month)
  const previous = new Map(categoryTotals(transactions, prevMonth).map((c) => [c.category, c.amount]))

  const top = current.find((c) => c.category !== 'housing') ?? current[0]
  if (top) {
    observations.push({
      id: 'top-category',
      title: `${getCategory(top.category).label} is your largest flexible category`,
      detail: `${money(top.amount)} this month, or ${formatPercent(top.share)} of all spending. Knowing your biggest categories is a good starting point for any plan.`,
      method: 'Sum of expenses per category this month, excluding housing, divided by total expenses.',
      tone: 'neutral',
    })
  }

  const changes = current
    .map((c) => ({ ...c, before: previous.get(c.category) ?? 0 }))
    .filter((c) => c.before > 0)
    .map((c) => ({ ...c, delta: subtractMoney(c.amount, c.before) }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  const biggest = changes[0]
  if (biggest && Math.abs(biggest.delta) >= 20) {
    const up = biggest.delta > 0
    observations.push({
      id: 'biggest-change',
      title: `${getCategory(biggest.category).label} ${up ? 'rose' : 'fell'} by ${money(Math.abs(biggest.delta))}`,
      detail: `Compared with last month (${money(biggest.before)} → ${money(biggest.amount)}). Seasonal events and one-off purchases often explain changes like this.`,
      method: 'This month’s category total minus last month’s; the largest absolute change is shown.',
      tone: 'neutral',
    })
  }

  const summary = summarizeMonth(transactions, month)
  const series = monthlySeries(transactions)
  const rates = series.map((s) => s.savingsRate).filter((r): r is number => r !== null)
  if (summary.savingsRate !== null && rates.length > 1) {
    const avg = rates.reduce((a, b) => a + b, 0) / rates.length
    const higher = summary.savingsRate >= avg
    observations.push({
      id: 'savings-rate',
      title: `You kept ${formatPercent(summary.savingsRate)} of your income this month`,
      detail: `Your ${series.length}-month average is ${formatPercent(avg)}. This month is ${higher ? 'at or above' : 'below'} that average.`,
      method: '(Income − expenses) ÷ income for each month, then a simple average.',
      tone: higher ? 'positive' : 'neutral',
    })
  }

  const near = budgets
    .map((b) => budgetStatus(b, transactions, month))
    .filter((s) => s.ratio >= 0.85)
    .sort((a, b) => b.ratio - a.ratio)
  if (near.length > 0) {
    const names = near.slice(0, 2).map((s) => getCategory(s.budget.category).label)
    observations.push({
      id: 'budgets-near',
      title: `${near.length} budget${near.length > 1 ? 's are' : ' is'} close to or past the limit you set`,
      detail: `${names.join(' and ')}${near.length > 2 ? ' and others' : ''}. You can adjust a limit at any time if it no longer reflects your plan.`,
      method: 'Spent this month ÷ monthly limit; shown when 85% or more.',
      tone: 'attention',
    })
  }

  const pattern = weekdayPattern(transactions, [month, prevMonth])
  const weekend = divideMoney(sumMoney(pattern.filter((p) => p.isWeekend).map((p) => p.average)), 2)
  const weekday = divideMoney(sumMoney(pattern.filter((p) => !p.isWeekend).map((p) => p.average)), 5)
  if (weekday > 0) {
    const ratio = weekend / weekday
    observations.push({
      id: 'weekend',
      title:
        ratio > 1.1
          ? 'An average weekend day costs more than a weekday'
          : 'Your spending is fairly even across the week',
      detail: `Average flexible spending is ${money(weekend)} per weekend day and ${money(weekday)} per weekday over the last two months.`,
      method: 'Non-housing expenses grouped by weekday, averaged over the number of weeks.',
      tone: 'neutral',
    })
  }

  return observations
}
