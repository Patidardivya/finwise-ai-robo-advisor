export type MoneyRounding = 'nearest' | 'up'

/** Converts rupees to integer paise without accepting or rounding sub-paise values. */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) throw new RangeError('Money amounts must be finite.')

  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(rupees))
  if (!match) throw new RangeError('Money amounts must have no more than two decimal places.')

  const paise = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0') || 0)
  if (!Number.isSafeInteger(paise)) throw new RangeError('Money amount is outside the supported range.')
  return match[1] === '-' ? -paise : paise
}

/** Converts integer paise to the rupee number format used by the current UI. */
export function paiseToRupees(paise: number): number {
  if (!Number.isSafeInteger(paise)) throw new RangeError('Paise amounts must be safe integers.')
  return paise / 100
}

export function addMoney(left: number, right: number): number {
  return paiseToRupees(rupeesToPaise(left) + rupeesToPaise(right))
}

export function subtractMoney(left: number, right: number): number {
  return paiseToRupees(rupeesToPaise(left) - rupeesToPaise(right))
}

export function sumMoney(amounts: readonly number[]): number {
  let totalPaise = 0
  for (const amount of amounts) {
    totalPaise += rupeesToPaise(amount)
    if (!Number.isSafeInteger(totalPaise)) throw new RangeError('Money total is outside the supported range.')
  }
  return paiseToRupees(totalPaise)
}

/** Divides a rupee amount and explicitly rounds the result to the nearest or next paise. */
export function divideMoney(amount: number, divisor: number, rounding: MoneyRounding = 'nearest'): number {
  if (!Number.isFinite(divisor) || divisor <= 0) throw new RangeError('Money divisor must be greater than zero.')
  const quotient = rupeesToPaise(amount) / divisor
  const resultPaise = rounding === 'up' ? Math.ceil(quotient) : Math.round(quotient)
  return paiseToRupees(resultPaise)
}
