import type { CsvImportPreview } from './transactionCsv'
import { CSV_MAX_ROWS } from './transactionCsv'
import { rupeesToPaise } from './money'

export const IMPORT_MAX_BODY_BYTES = 16 * 1024

export interface PreparedTransactionImport {
  readonly requestId: string
  readonly count: number
  readonly body: string
}

export interface TransactionImportReceipt {
  requestId: string
  importedCount: number
  replayed: boolean
}

export function prepareTransactionImport(
  preview: CsvImportPreview,
  requestId: string,
): PreparedTransactionImport {
  if (
    !preview.canImport ||
    preview.fileErrors.length > 0 ||
    preview.rows.length === 0 ||
    preview.rows.length > CSV_MAX_ROWS
  ) {
    throw new Error('Correct the CSV validation errors before importing.')
  }

  const transactions = preview.rows.map((row) => {
    if (!row.transaction || row.errors.length > 0) {
      throw new Error('Invalid transaction row.')
    }

    const input = row.transaction

    return {
      description: input.description,
      amountPaise: rupeesToPaise(input.amount),
      currency: 'INR',
      type: input.type,
      category: input.category,
      date: input.date,
      ...(input.note ? { note: input.note } : {}),
    }
  })

  const body = JSON.stringify({
    requestId,
    transactions,
  })

  if (
    new TextEncoder().encode(body).byteLength >
    IMPORT_MAX_BODY_BYTES
  ) {
    throw new Error(
      'This import exceeds the API request limit. Split the CSV into smaller files.',
    )
  }

  return {
    requestId,
    count: transactions.length,
    body,
  }
}

export function validateImportReceipt(
  value: unknown,
  expected: PreparedTransactionImport,
): TransactionImportReceipt {
  if (
    !value ||
    typeof value !== 'object' ||
    !('requestId' in value) ||
    value.requestId !== expected.requestId ||
    !('importedCount' in value) ||
    value.importedCount !== expected.count ||
    !('replayed' in value) ||
    typeof value.replayed !== 'boolean'
  ) {
    throw new Error(
      'Import confirmation could not be verified. Retry the same request.',
    )
  }

  return {
    requestId: expected.requestId,
    importedCount: expected.count,
    replayed: value.replayed,
  }
}
