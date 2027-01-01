import type { Transaction } from '../types/finance'
import { rupeesToPaise } from './money'

function escapeCsvText(value: string): string {
  // Prevent spreadsheet applications from interpreting text as formulas.
  const dangerous =
    /^[\s\u0000-\u001f\u007f]*[=+\-@＝＋－＠]/u.test(value) ||
    /^[\u0000-\u001f\u007f]/u.test(value)

  const safe = dangerous ? "'" + value : value

  return '"' + safe.replace(/"/g, '""') + '"'
}

function formatAmount(amount: number): string {
  const paise = rupeesToPaise(amount)
  const absolute = Math.abs(paise)

  const whole = Math.floor(absolute / 100)
  const fraction = String(absolute % 100).padStart(2, '0')

  return `${paise < 0 ? '-' : ''}${whole}.${fraction}`
}

export function serializeTransactionReportCsv(
  transactions: readonly Transaction[],
): string {
  const header = 'date,description,amount,type,category,note'

  const rows = transactions.map((transaction) =>
    [
      escapeCsvText(transaction.date),
      escapeCsvText(transaction.description),
      formatAmount(transaction.amount),
      escapeCsvText(transaction.type),
      escapeCsvText(transaction.category),
      escapeCsvText(transaction.note ?? ''),
    ].join(','),
  )

  // UTF-8 BOM improves compatibility with spreadsheet applications.
  return '\uFEFF' + [header, ...rows].join('\r\n') + '\r\n'
}

export function downloadReportCsv(
  csv: string,
  filename: string,
): void {
  const file = new Blob(
    [csv],
    { type: 'text/csv;charset=utf-8' },
  )

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')

  try {
    link.href = url
    link.download = filename

    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000,
    )
  }
}
