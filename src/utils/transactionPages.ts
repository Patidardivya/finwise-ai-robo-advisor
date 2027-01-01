import type {
  CategoryId,
  Transaction,
  TransactionType,
} from '../types/finance'

import { CATEGORIES } from '../data/categories'
import { paiseToRupees } from './money'
import { isValidISODate } from './format'

export const TRANSACTION_PAGE_SIZE = 25

export interface TransactionPageQuery {
  limit?: number
  cursor?: string
  q?: string
  type?: TransactionType
  category?: CategoryId
  from?: string
  to?: string
}

export interface TransactionPage {
  transactions: Transaction[]
  limit: number
  nextCursor: string | null
  matchingCount: number
  totalCount: number
  totals: {
    income: number
    expenses: number
  }
}

function isCursor(value: unknown): value is string {
  return typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 512 &&
    /^[A-Za-z0-9_-]+$/.test(value)
}

function validDate(value: string): boolean {
  return !value.startsWith('0000-') && isValidISODate(value)
}

export function buildTransactionPagePath(
  query: TransactionPageQuery,
): string {
  const params = new URLSearchParams()

  const limit = query.limit ?? TRANSACTION_PAGE_SIZE

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new RangeError('Invalid transaction page size.')
  }

  params.set('limit', String(limit))

  if (query.cursor !== undefined) {
    if (!isCursor(query.cursor)) {
      throw new Error('Invalid transaction cursor.')
    }

    params.set('cursor', query.cursor)
  }

  const search = query.q?.trim()

  if (
    query.q !== undefined &&
    (
      query.q.length > 100 ||
      /[\u0000-\u001f\u007f]/.test(query.q)
    )
  ) {
    throw new Error('Invalid transaction search.')
  }

  if (search) params.set('q', search)

  if (query.type) params.set('type', query.type)
  if (query.category) params.set('category', query.category)

  if (
    (query.from && !validDate(query.from)) ||
    (query.to && !validDate(query.to)) ||
    (query.from && query.to && query.from > query.to)
  ) {
    throw new RangeError('Invalid transaction date range.')
  }

  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)

  return `finance/transactions?${params.toString()}`
}

function record(value: unknown): Record<string, unknown> {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    throw new Error('Invalid transaction page response.')
  }

  return value as Record<string, unknown>
}

function isNonnegativeInteger(
  value: unknown,
): value is number {
  return typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
}

function decodeTransaction(value: unknown): Transaction {
  const row = record(value)

  const category = CATEGORIES.find(
    (item) => item.id === row.category,
  )

  if (
    typeof row.id !== 'string' ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(row.id) ||
    typeof row.description !== 'string' ||
    !isNonnegativeInteger(row.amountPaise) ||
    row.amountPaise === 0 ||
    row.currency !== 'INR' ||
    !category ||
    category.type !== row.type ||
    typeof row.date !== 'string' ||
    !validDate(row.date) ||
    (
      row.note !== undefined &&
      typeof row.note !== 'string'
    )
  ) {
    throw new Error('Invalid transaction record returned by API.')
  }

  return {
    id: row.id,
    description: row.description,
    amount: paiseToRupees(row.amountPaise),
    type: category.type,
    category: category.id,
    date: row.date,
    note: row.note,
  }
}

export function decodeTransactionPage(
  value: unknown,
): TransactionPage {
  const response = record(value)
  const totals = record(response.totals)

  if (
    !Array.isArray(response.transactions) ||
    !isNonnegativeInteger(response.limit) ||
    response.limit < 1 ||
    response.limit > 100 ||
    response.transactions.length > response.limit ||
    !isNonnegativeInteger(response.matchingCount) ||
    !isNonnegativeInteger(response.totalCount) ||
    response.matchingCount > response.totalCount ||
    response.transactions.length > response.matchingCount ||
    (response.nextCursor !== null && !isCursor(response.nextCursor)) ||
    !isNonnegativeInteger(totals.incomePaise) ||
    !isNonnegativeInteger(totals.expensePaise) ||
    totals.currency !== 'INR'
  ) {
    throw new Error('Invalid transaction page response.')
  }

  if (
    response.nextCursor !== null &&
    (
      response.transactions.length !== response.limit ||
      response.matchingCount <= response.transactions.length
    )
  ) {
    throw new Error('Invalid transaction pagination boundary.')
  }

  const transactions = response.transactions.map(
    decodeTransaction,
  )

  if (
    new Set(transactions.map((row) => row.id)).size !==
    transactions.length
  ) {
    throw new Error('Duplicate transactions returned by API.')
  }

  return {
    transactions,
    limit: response.limit,
    nextCursor: response.nextCursor,
    matchingCount: response.matchingCount,
    totalCount: response.totalCount,

    totals: {
      income: paiseToRupees(totals.incomePaise),
      expenses: paiseToRupees(totals.expensePaise),
    },
  }
}
