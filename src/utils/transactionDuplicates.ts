import type { TransactionInput } from '../types/finance'
import type { CsvTransactionRow } from './transactionCsv'
import { rupeesToPaise } from './money'

export interface CsvDuplicateWarning {
  line: number
  matchesExisting: boolean
  repeatedInFile: boolean
}

function normalizeDescription(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

function transactionKey(transaction: TransactionInput): string {
  return JSON.stringify([
    transaction.date,
    rupeesToPaise(transaction.amount),
    transaction.type,
    transaction.category,
    normalizeDescription(transaction.description),
  ])
}

export function findCsvDuplicates(
  rows: readonly CsvTransactionRow[],
  existing: readonly TransactionInput[],
): CsvDuplicateWarning[] {
  const existingKeys = new Set(
    existing.map(transactionKey),
  )

  const counts = new Map<string, number>()

  for (const row of rows) {
    if (!row.transaction) continue

    const key = transactionKey(row.transaction)

    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  const warnings: CsvDuplicateWarning[] = []

  for (const row of rows) {
    if (!row.transaction) continue

    const key = transactionKey(row.transaction)

    const matchesExisting = existingKeys.has(key)
    const repeatedInFile = (counts.get(key) ?? 0) > 1

    if (matchesExisting || repeatedInFile) {
      warnings.push({
        line: row.line,
        matchesExisting,
        repeatedInFile,
      })
    }
  }

  return warnings
}
