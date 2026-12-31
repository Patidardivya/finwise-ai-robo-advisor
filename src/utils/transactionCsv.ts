import { CATEGORIES } from '../data/categories'
import type { TransactionInput } from '../types/finance'
import { isValidISODate } from './format'
import { parseAmount } from './validation'
import { rupeesToPaise } from './money'

export const CSV_MAX_BYTES = 128 * 1024
export const CSV_MAX_ROWS = 100

const HEADER = [
  'date',
  'description',
  'amount',
  'type',
  'category',
] as const

export interface CsvTransactionRow {
  line: number
  transaction: TransactionInput | null
  errors: string[]
}

export interface CsvImportPreview {
  rows: CsvTransactionRow[]
  fileErrors: string[]
  canImport: boolean
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = []
  let field = ''
  let quoted = false
  let closed = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]

    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          field += '"'
          i++
        } else {
          quoted = false
          closed = true
        }
      } else {
        field += char
      }

      continue
    }

    if (char === ',') {
      fields.push(field)
      field = ''
      closed = false
      continue
    }

    if (closed) {
      throw new Error('Unexpected text after a quoted field.')
    }

    if (char === '"') {
      if (field.length !== 0) {
        throw new Error('Unexpected quotation mark.')
      }

      quoted = true
    } else {
      field += char
    }
  }

  if (quoted) {
    throw new Error('Unclosed quoted field or multiline value.')
  }

  fields.push(field)
  return fields
}

function validateRow(
  fields: string[],
  line: number,
  expectedColumns: number,
): CsvTransactionRow {
  const errors: string[] = []

  if (fields.length !== expectedColumns) {
    return {
      line,
      transaction: null,
      errors: ['Incorrect number of columns.'],
    }
  }

  if (fields.some((field) => /[\u0000-\u001f\u007f]/.test(field))) {
    return {
      line,
      transaction: null,
      errors: ['Control characters are not supported.'],
    }
  }

  const [
    date,
    description,
    amountText,
    typeText,
    categoryText,
    note = '',
  ] = fields.map((field) => field.trim())

  const type = typeText.toLowerCase()

  const category = CATEGORIES.find(
    (item) => item.id === categoryText.toLowerCase(),
  )

  const amount = parseAmount(amountText)

  if (!isValidISODate(date) || date.startsWith('0000-')) {
    errors.push('Date must be a valid YYYY-MM-DD date.')
  }

  if (description.length < 1 || description.length > 200) {
    errors.push('Description must contain 1-200 characters.')
  }

  if (
    amount === null ||
    rupeesToPaise(amount) > 100_000_000_000
  ) {
    errors.push('Invalid positive INR amount.')
  }

  if (type !== 'income' && type !== 'expense') {
    errors.push('Type must be income or expense.')
  }

  if (!category) {
    errors.push('Unknown transaction category.')
  } else if (category.type !== type) {
    errors.push('Category does not match transaction type.')
  }

  if (note.length > 500) {
    errors.push('Note cannot exceed 500 characters.')
  }

  if (
    errors.length ||
    amount === null ||
    !category ||
    (type !== 'income' && type !== 'expense')
  ) {
    return { line, transaction: null, errors }
  }

  return {
    line,
    errors: [],
    transaction: {
      date,
      description,
      amount,
      type,
      category: category.id,
      ...(note ? { note } : {}),
    },
  }
}

function fileError(message: string): CsvImportPreview {
  return {
    rows: [],
    fileErrors: [message],
    canImport: false,
  }
}

export function parseTransactionCsv(
  text: string,
): CsvImportPreview {
  if (new TextEncoder().encode(text).length > CSV_MAX_BYTES) {
    return fileError('CSV file exceeds 128 KB.')
  }

  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)
    .map((content, index) => ({
      content,
      line: index + 1,
    }))
    .filter((row) => row.content.trim() !== '')

  if (lines.length < 2) {
    return fileError('A header and at least one transaction are required.')
  }

  if (lines.length - 1 > CSV_MAX_ROWS) {
    return fileError('A CSV file may contain at most 100 transactions.')
  }

  let headers: string[]

  try {
    headers = parseCsvLine(lines[0].content)
      .map((header) => header.trim().toLowerCase())
  } catch {
    return fileError('Invalid CSV header.')
  }

  const validHeader =
    (headers.length === 5 ||
      (headers.length === 6 && headers[5] === 'note')) &&
    HEADER.every((header, index) => headers[index] === header)

  if (!validHeader) {
    return fileError(
      'Expected columns: date,description,amount,type,category[,note].',
    )
  }

  const rows = lines.slice(1).map((row): CsvTransactionRow => {
    try {
      return validateRow(
        parseCsvLine(row.content),
        row.line,
        headers.length,
      )
    } catch (error) {
      return {
        line: row.line,
        transaction: null,
        errors: [
          error instanceof Error ? error.message : 'Invalid CSV row.',
        ],
      }
    }
  })

  return {
    rows,
    fileErrors: [],
    canImport: rows.every(
      (row) => row.transaction !== null && row.errors.length === 0,
    ),
  }
}
