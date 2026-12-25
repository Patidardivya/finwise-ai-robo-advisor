import { paiseToRupees } from './money'

function parsePaise(raw: string): number | null {
  const value = raw.trim()
  const validPlainNumber = /^\d+(?:\.\d{1,2})?$/.test(value)
  const validIndianGrouping = /^\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d{1,2})?$/.test(value)
  if (!validPlainNumber && !validIndianGrouping) return null

  const [whole, fraction = ''] = value.replace(/,/g, '').split('.')
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0') || 0)
  return Number.isSafeInteger(paise) ? paise : null
}

/** Parses a positive rupee amount with at most two decimal places. */
export function parseAmount(raw: string): number | null {
  const paise = parsePaise(raw)
  return paise !== null && paise > 0 ? paiseToRupees(paise) : null
}

/** Like parseAmount but also accepts zero. */
export function parseAmountOrZero(raw: string): number | null {
  const paise = parsePaise(raw)
  return paise !== null ? paiseToRupees(paise) : null
}

export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
