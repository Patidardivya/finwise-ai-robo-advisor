import type { Transaction, CategoryId } from '../types/finance'
import { summarizeRecordedPeriod } from './analytics'
import { addMoney } from './money'
import { isValidISODate, todayISO } from './format'

export interface ReportRange {
  startDate: string
  endDate: string
}

export type ReportPreset = 'month' | 'quarter' | 'year'

export function validateReportRange(range: ReportRange): void {
  const { startDate, endDate } = range

  if (
    !isValidISODate(startDate) ||
    !isValidISODate(endDate) ||
    startDate.startsWith('0000-') ||
    endDate.startsWith('0000-')
  ) {
    throw new RangeError('Select valid calendar dates.')
  }

  if (startDate > endDate) {
    throw new RangeError(
      'Start date must not be after the end date.',
    )
  }
}

export function getReportRange(
  preset: ReportPreset,
  asOf: string = todayISO(),
): ReportRange {
  validateReportRange({
    startDate: asOf,
    endDate: asOf,
  })

  const year = asOf.slice(0, 4)
  const month = Number(asOf.slice(5, 7))

  const startMonth =
    preset === 'year'
      ? 1
      : preset === 'quarter'
        ? Math.floor((month - 1) / 3) * 3 + 1
        : month

  return {
    startDate:
      `${year}-${String(startMonth).padStart(2, '0')}-01`,
    endDate: asOf,
  }
}

export function filterReportTransactions(
  transactions: readonly Transaction[],
  range: ReportRange,
): Transaction[] {
  validateReportRange(range)

  return transactions
    .filter(
      (transaction) =>
        transaction.date >= range.startDate &&
        transaction.date <= range.endDate,
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.id.localeCompare(b.id),
    )
}

function monthIndex(date: string): number {
  return (
    Number(date.slice(0, 4)) * 12 +
    Number(date.slice(5, 7)) - 1
  )
}

function monthLabel(index: number): string {
  const year = Math.floor(index / 12)
  const month = index % 12 + 1

  return (
    `${String(year).padStart(4, '0')}-` +
    String(month).padStart(2, '0')
  )
}

export function buildFinancialReport(
  transactions: readonly Transaction[],
  range: ReportRange,
) {
  const selected = filterReportTransactions(
    transactions,
    range,
  )

  const summary = summarizeRecordedPeriod(selected)

  const categoryAmounts = new Map<CategoryId, number>()
  const monthlyRecords = new Map<string, Transaction[]>()

  for (const transaction of selected) {
    const month = transaction.date.slice(0, 7)

    const records = monthlyRecords.get(month) ?? []

    records.push(transaction)
    monthlyRecords.set(month, records)

    if (transaction.type === 'expense') {
      const previous =
        categoryAmounts.get(transaction.category) ?? 0

      categoryAmounts.set(
        transaction.category,
        addMoney(previous, transaction.amount),
      )
    }
  }

  const categories = Array.from(
    categoryAmounts,
    ([category, amount]) => ({
      category,
      amount,
      share:
        summary.expenses > 0
          ? amount / summary.expenses
          : 0,
    }),
  ).sort(
    (a, b) =>
      b.amount - a.amount ||
      a.category.localeCompare(b.category),
  )

  const monthly = []

  const firstMonth = monthIndex(range.startDate)
  const lastMonth = monthIndex(range.endDate)

  for (
    let index = firstMonth;
    index <= lastMonth;
    index++
  ) {
    const month = monthLabel(index)

    const records = monthlyRecords.get(month) ?? []

    monthly.push({
      month,
      hasRecords: records.length > 0,
      ...summarizeRecordedPeriod(records),
    })
  }

  return {
    range: { ...range },
    currency: 'INR' as const,
    hasRecords: selected.length > 0,
    summary,
    categories,
    monthly,
    transactions: selected,
  }
}
