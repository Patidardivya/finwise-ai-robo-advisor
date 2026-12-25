import type {
  Budget,
  CategoryId,
  CategoryTotal,
  MonthSummary,
  SavingsGoal,
  Transaction,
} from '@/types/finance'
import { formatMonth, parseISODate, todayISO } from './format'
import { addMoney, divideMoney, subtractMoney, sumMoney } from './money'

export const monthKey = (isoDate: string) => isoDate.slice(0, 7)

export function previousMonthKey(key: string) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 2, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Sorted list of month keys present in the data (oldest first). */
export function listMonths(transactions: Transaction[]) {
  return Array.from(new Set(transactions.map((t) => monthKey(t.date)))).sort()
}

/** The most recent month that has data — the "current" month in the prototype. */
export function latestMonth(transactions: Transaction[]) {
  const months = listMonths(transactions)
  return months[months.length - 1] ?? todayISO().slice(0, 7)
}

export function summarizeMonth(transactions: Transaction[], month: string): MonthSummary {
  let income = 0
  let expenses = 0
  for (const t of transactions) {
    if (monthKey(t.date) !== month) continue
    if (t.type === 'income') income = addMoney(income, t.amount)
    else expenses = addMoney(expenses, t.amount)
  }
  const net = subtractMoney(income, expenses)
  return {
    month,
    label: formatMonth(month),
    income,
    expenses,
    net,
    savingsRate: income > 0 ? net / income : null,
  }
}

export function monthlySeries(transactions: Transaction[], months = listMonths(transactions)): MonthSummary[] {
  return months.map((m) => summarizeMonth(transactions, m))
}

export function categoryTotals(transactions: Transaction[], month?: string): CategoryTotal[] {
  const totals = new Map<CategoryId, number>()
  let sum = 0
  for (const t of transactions) {
    if (t.type !== 'expense') continue
    if (month && monthKey(t.date) !== month) continue
    totals.set(t.category, addMoney(totals.get(t.category) ?? 0, t.amount))
    sum = addMoney(sum, t.amount)
  }
  return Array.from(totals, ([category, amount]) => ({
    category,
    amount,
    share: sum > 0 ? amount / sum : 0,
  })).sort((a, b) => b.amount - a.amount)
}

export function spentInCategory(transactions: Transaction[], category: CategoryId, month: string) {
  return sumMoney(
    transactions
      .filter((t) => t.type === 'expense' && t.category === category && monthKey(t.date) === month)
      .map((t) => t.amount),
  )
}

export interface BudgetStatus {
  budget: Budget
  spent: number
  remaining: number
  ratio: number
  state: 'on-track' | 'near-limit' | 'over'
}

export function budgetStatus(budget: Budget, transactions: Transaction[], month: string): BudgetStatus {
  const spent = spentInCategory(transactions, budget.category, month)
  const ratio = budget.limit > 0 ? spent / budget.limit : 0
  return {
    budget,
    spent,
    remaining: subtractMoney(budget.limit, spent),
    ratio,
    state: ratio > 1 ? 'over' : ratio >= 0.85 ? 'near-limit' : 'on-track',
  }
}

/** Whole months from `from` until `to`, counting a partial month as one. Minimum 0. */
export function monthsUntil(fromISO: string, toISO: string) {
  const from = parseISODate(fromISO)
  const to = parseISODate(toISO)
  if (to <= from) return 0
  const months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth())
  const partialMonth = to.getDate() > from.getDate() ? 1 : 0
  return Math.max(1, months + partialMonth)
}

export interface GoalProjection {
  remaining: number
  progress: number
  monthsLeft: number
  monthlyNeeded: number | null
  isComplete: boolean
  isPastDue: boolean
}

export function projectGoal(goal: SavingsGoal, todayISO: string): GoalProjection {
  const remaining = Math.max(0, subtractMoney(goal.targetAmount, goal.savedAmount))
  const progress = goal.targetAmount > 0 ? Math.min(1, goal.savedAmount / goal.targetAmount) : 0
  const monthsLeft = monthsUntil(todayISO, goal.targetDate)
  const isComplete = remaining === 0
  const isPastDue = !isComplete && monthsLeft === 0
  return {
    remaining,
    progress,
    monthsLeft,
    monthlyNeeded: isComplete ? 0 : monthsLeft > 0 ? divideMoney(remaining, monthsLeft, 'up') : null,
    isComplete,
    isPastDue,
  }
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

/** Average spend per weekday across the given months. */
export function weekdayPattern(transactions: Transaction[], months: string[]) {
  const totals = WEEKDAYS.map(() => 0)
  for (const t of transactions) {
    if (t.type !== 'expense' || !months.includes(monthKey(t.date))) continue
    if (t.category === 'housing') continue
    const day = (parseISODate(t.date).getDay() + 6) % 7
    totals[day] = addMoney(totals[day], t.amount)
  }
  const weeks = Math.max(1, months.length * 4.33)
  return WEEKDAYS.map((day, i) => ({ day, average: divideMoney(totals[i], weeks), isWeekend: i >= 5 }))
}

