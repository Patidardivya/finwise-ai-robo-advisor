import type { CurrencyCode } from '@/types/app'
import { rupeesToPaise } from './money'

const DATE_LOCALE = 'en-IN'

const LOCALE_BY_CURRENCY: Record<CurrencyCode, string> = {
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
  INR: 'en-IN',
  CAD: 'en-CA',
  AUD: 'en-AU',
  JPY: 'ja-JP',
  AED: 'en-AE',
  CHF: 'en-CH',
  SGD: 'en-SG',
}

export const CURRENCY_OPTIONS: { code: CurrencyCode; label: string }[] = [
  { code: 'INR', label: 'Indian Rupee (INR)' },
  { code: 'USD', label: 'US Dollar (USD)' },
  { code: 'EUR', label: 'Euro (EUR)' },
  { code: 'GBP', label: 'British Pound (GBP)' },
  { code: 'CAD', label: 'Canadian Dollar (CAD)' },
  { code: 'AUD', label: 'Australian Dollar (AUD)' },
  { code: 'JPY', label: 'Japanese Yen (JPY)' },
  { code: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'CHF', label: 'Swiss Franc (CHF)' },
  { code: 'SGD', label: 'Singapore Dollar (SGD)' },
]

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCY_OPTIONS.some((option) => option.code === value)
}

export interface CurrencyFormatOptions {
  compact?: boolean
  decimals?: boolean
  signed?: boolean
}

export function formatCurrency(amount: number, currency: CurrencyCode, options: CurrencyFormatOptions = {}) {
  const { compact = false, decimals = true, signed = false } = options
  const amountHasPaise = rupeesToPaise(amount) % 100 !== 0
  const formatter = new Intl.NumberFormat(LOCALE_BY_CURRENCY[currency], {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    minimumFractionDigits: compact || !decimals || !amountHasPaise ? 0 : 2,
    maximumFractionDigits: compact ? 1 : decimals ? 2 : 0,
    signDisplay: signed ? 'exceptZero' : 'auto',
  })
  return formatter.format(amount)
}

/** Selects INR when a usable conversion rate is unavailable. */
export function resolveDisplayCurrency(
  currency: CurrencyCode,
  unitsPerInr?: number | null,
): CurrencyCode {
  if (currency === 'INR') return 'INR'

  return typeof unitsPerInr === 'number' &&
    Number.isFinite(unitsPerInr) &&
    unitsPerInr > 0
    ? currency
    : 'INR'
}

/** Formats an INR amount using an approximate reference exchange rate. */
export function formatDisplayCurrency(
  amount: number,
  currency: CurrencyCode,
  unitsPerInr?: number | null,
  options: CurrencyFormatOptions = {},
): string {
  const effectiveCurrency = resolveDisplayCurrency(
    currency,
    unitsPerInr,
  )

  if (effectiveCurrency === 'INR') {
    return formatCurrency(amount, 'INR', options)
  }

  // Validate the original monetary amount in integer paise.
  const paise = rupeesToPaise(amount)

  const converted = (paise / 100) * unitsPerInr!

  if (!Number.isFinite(converted)) {
    throw new RangeError('Converted amount is outside the supported range.')
  }

  const {
    compact = false,
    decimals = true,
    signed = false,
  } = options

  const fractionDigits =
    effectiveCurrency === 'JPY' || !decimals ? 0 : 2

  return new Intl.NumberFormat(
    LOCALE_BY_CURRENCY[effectiveCurrency],
    {
      style: 'currency',
      currency: effectiveCurrency,
      notation: compact ? 'compact' : 'standard',
      minimumFractionDigits: compact ? 0 : fractionDigits,
      maximumFractionDigits: compact ? 1 : fractionDigits,
      signDisplay: signed ? 'exceptZero' : 'auto',
    },
  ).format(converted)
}

export function formatPercent(value: number, fractionDigits = 0) {
  return new Intl.NumberFormat(DATE_LOCALE, {
    style: 'percent',
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  }).format(value)
}

function localDate(year: number, month: number, day: number) {
  const date = new Date(0)
  date.setFullYear(year, month - 1, day)
  date.setHours(0, 0, 0, 0)
  return date
}

/** Parses YYYY-MM-DD as a local date (avoids UTC off-by-one shifts). */
export function parseISODate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) throw new RangeError('Date must use the YYYY-MM-DD format.')
  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = localDate(year, month, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new RangeError('Date must be a valid calendar date.')
  }
  return date
}

export function isValidISODate(iso: string): boolean {
  try {
    parseISODate(iso)
    return true
  } catch {
    return false
  }
}

export function toISODate(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayISO() {
  return toISODate(new Date())
}

export function formatDate(iso: string, style: 'short' | 'long' = 'short') {
  return parseISODate(iso).toLocaleDateString(DATE_LOCALE, {
    month: 'short',
    day: 'numeric',
    year: style === 'long' ? 'numeric' : undefined,
  })
}

export function formatMonth(monthKey: string, style: 'short' | 'long' = 'short') {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) throw new RangeError('Month must use the YYYY-MM format.')
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) throw new RangeError('Month must be a valid calendar month.')
  return localDate(year, month, 1).toLocaleDateString(DATE_LOCALE, {
    month: style === 'long' ? 'long' : 'short',
    year: style === 'long' ? 'numeric' : undefined,
  })
}
