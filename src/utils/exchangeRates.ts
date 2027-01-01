import type { CurrencyCode } from '../types/app'
import { isCurrencyCode } from './format'

const DAY_MS = 24 * 60 * 60 * 1000
const CLOCK_TOLERANCE_MS = 5 * 60 * 1000

export interface ReferenceRate {
  currency: Exclude<CurrencyCode, 'INR'>
  unitsPerInr: number
  date: string
}

export interface ExchangeRateSnapshot {
  base: 'INR'
  source: 'Frankfurter'
  retrievedAt: string
  stale: boolean
  rates: ReferenceRate[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
}

function calendarDate(value: string): number {
  const date = new Date(`${value}T00:00:00.000Z`)

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error('Invalid exchange rate date.')
  }

  return date.getTime()
}

function usableSnapshot(
  snapshot: ExchangeRateSnapshot,
  now: number,
): boolean {
  const age = now - Date.parse(snapshot.retrievedAt)

  return age >= -CLOCK_TOLERANCE_MS && age < DAY_MS
}

export function getUsableReferenceRate(
  snapshot: ExchangeRateSnapshot | null,
  currency: CurrencyCode,
  now = Date.now(),
): ReferenceRate | null {
  if (!snapshot || !usableSnapshot(snapshot, now)) {
    return null
  }

  const today = calendarDate(
    new Date(now).toISOString().slice(0, 10),
  )

  const rate = snapshot.rates.find(
    (entry) => entry.currency === currency,
  )

  if (!rate) return null

  const age = today - calendarDate(rate.date)

  return age >= 0 && age <= 7 * DAY_MS
    ? rate
    : null
}

export function parseExchangeRateSnapshot(
  input: unknown,
  now = Date.now(),
): ExchangeRateSnapshot {
  if (
    !isRecord(input) ||
    input.base !== 'INR' ||
    input.source !== 'Frankfurter' ||
    typeof input.retrievedAt !== 'string' ||
    typeof input.stale !== 'boolean' ||
    !Array.isArray(input.rates) ||
    input.rates.length < 1 ||
    input.rates.length > 9
  ) {
    throw new Error('Invalid exchange rate response.')
  }

  const retrieved = new Date(input.retrievedAt)

  if (
    !Number.isFinite(retrieved.getTime()) ||
    retrieved.toISOString() !== input.retrievedAt
  ) {
    throw new Error('Invalid exchange rate timestamp.')
  }

  const retrievedDay = calendarDate(
    input.retrievedAt.slice(0, 10),
  )

  const seen = new Set<string>()
  const rates: ReferenceRate[] = []

  for (const entry of input.rates) {
    if (
      !isRecord(entry) ||
      typeof entry.currency !== 'string' ||
      !isCurrencyCode(entry.currency) ||
      entry.currency === 'INR' ||
      typeof entry.unitsPerInr !== 'number' ||
      !Number.isFinite(entry.unitsPerInr) ||
      entry.unitsPerInr <= 0 ||
      typeof entry.date !== 'string'
    ) {
      throw new Error('Invalid reference rate.')
    }

    if (seen.has(entry.currency)) {
      throw new Error('Duplicate reference rate.')
    }

    seen.add(entry.currency)

    if (calendarDate(entry.date) > retrievedDay) {
      throw new Error('Future exchange rate date.')
    }

    rates.push({
      currency: entry.currency,
      unitsPerInr: entry.unitsPerInr,
      date: entry.date,
    })
  }

  const snapshot: ExchangeRateSnapshot = {
    base: 'INR',
    source: 'Frankfurter',
    retrievedAt: input.retrievedAt,
    stale: input.stale,
    rates,
  }

  if (!usableSnapshot(snapshot, now)) {
    throw new Error('Exchange rate snapshot expired.')
  }

  snapshot.rates = rates.filter(
    (rate) =>
      getUsableReferenceRate(snapshot, rate.currency, now) !== null,
  )

  if (snapshot.rates.length === 0) {
    throw new Error('No usable exchange rates.')
  }

  return snapshot
}
