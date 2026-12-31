import type { Transaction } from '../types/finance'
import {
  categoryTotals,
  monthKey,
  previousMonthKey,
} from './finance'
import { addMoney, divideMoney, subtractMoney, sumMoney } from './money'
import { parseISODate } from './format'

export function summarizeRecordedPeriod(
  transactions: Transaction[],
) {
  const income = sumMoney(
    transactions
      .filter((t) => t.type === 'income')
      .map((t) => t.amount),
  )

  const expenses = sumMoney(
    transactions
      .filter((t) => t.type === 'expense')
      .map((t) => t.amount),
  )

  const net = subtractMoney(income, expenses)

  return {
    income,
    expenses,
    net,
    transactionCount: transactions.length,
    savingsRate: income > 0 ? net / income : null,
  }
}

export function compareMonthlyCategories(
  transactions: Transaction[],
  month: string,
) {
  const previousMonth = previousMonthKey(month)

  const hasCurrentRecords = transactions.some(
    (t) => monthKey(t.date) === month,
  )

  const hasPreviousRecords = transactions.some(
    (t) => monthKey(t.date) === previousMonth,
  )

  const current = new Map(
    categoryTotals(transactions, month)
      .map((c) => [c.category, c.amount]),
  )

  const previous = new Map(
    categoryTotals(transactions, previousMonth)
      .map((c) => [c.category, c.amount]),
  )

  const categories = new Set([
    ...current.keys(),
    ...previous.keys(),
  ])

  const rows = Array.from(categories, (category) => {
    const now = hasCurrentRecords
      ? current.get(category) ?? 0
      : null

    const before = hasPreviousRecords
      ? previous.get(category) ?? 0
      : null

    const difference =
      now !== null && before !== null
        ? subtractMoney(now, before)
        : null

    const changeRate =
      difference !== null &&
      before !== null &&
      before > 0
        ? difference / before
        : null

    return {
      category,
      now,
      before,
      difference,
      changeRate,
    }
  })

  rows.sort(
    (a, b) =>
      (b.now ?? b.before ?? 0) -
      (a.now ?? a.before ?? 0) ||
      a.category.localeCompare(b.category),
  )

  return {
    month,
    previousMonth,
    hasCurrentRecords,
    hasPreviousRecords,
    rows,
  }
}

export function recordedWeekdayPattern(
  transactions: Transaction[],
  months: string[],
) {
  const selectedMonths = new Set(months)
  const dailyTotals = new Map<string, number>()

  for (const transaction of transactions) {
    if (
      transaction.type !== 'expense' ||
      transaction.category === 'housing' ||
      !selectedMonths.has(monthKey(transaction.date))
    ) continue

    const previous = dailyTotals.get(transaction.date) ?? 0

    dailyTotals.set(
      transaction.date,
      addMoney(previous, transaction.amount),
    )
  }

  const weekdays = [
    'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun',
  ] as const

  const groups = weekdays.map((day, index) => ({
    day,
    total: 0,
    recordedDays: 0,
    isWeekend: index >= 5,
  }))

  for (const [date, amount] of dailyTotals) {
    const index = (parseISODate(date).getDay() + 6) % 7
    const group = groups[index]

    group.total = addMoney(group.total, amount)
    group.recordedDays += 1
  }

  const rows = groups.map((group) => ({
    ...group,
    average: group.recordedDays > 0
      ? divideMoney(group.total, group.recordedDays)
      : null,
  }))

  function summarizeDays(isWeekend: boolean) {
    const matching = groups.filter(
      (group) => group.isWeekend === isWeekend,
    )

    const total = sumMoney(
      matching.map((group) => group.total),
    )

    const recordedDays = matching.reduce(
      (sum, group) => sum + group.recordedDays,
      0,
    )

    return {
      total,
      recordedDays,
      average: recordedDays > 0
        ? divideMoney(total, recordedDays)
        : null,
    }
  }

  return {
    rows,
    weekday: summarizeDays(false),
    weekend: summarizeDays(true),
  }
}
