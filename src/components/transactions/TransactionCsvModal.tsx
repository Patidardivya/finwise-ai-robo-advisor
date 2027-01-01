import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { Modal } from '@/components/common/Modal'
import { Button } from '@/components/common/Button'
import { getCategory } from '@/data/categories'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { useFinance } from '@/hooks/FinanceProvider'
import { findCsvDuplicates } from '@/utils/transactionDuplicates'
import { getAccessToken, USE_MOCK_API } from '@/services/apiClient'
import { importTransactions } from '@/services/transactionImportService'
import {
  prepareTransactionImport,
  type PreparedTransactionImport,
  type TransactionImportReceipt,
} from '@/utils/transactionImport'
import {
  CSV_MAX_BYTES,
  CSV_MAX_ROWS,
  parseTransactionCsv,
  type CsvImportPreview,
} from '@/utils/transactionCsv'
import { sumMoney } from '@/utils/money'

interface TransactionCsvModalProps {
  open: boolean
  onClose: () => void
}

export function TransactionCsvModal({
  open,
  onClose,
}: TransactionCsvModalProps) {
  const inputId = useId()
  const helpId = useId()
  const requestId = useRef(0)
  const { baseMoney: money } = usePreferences()
  const { transactions, status, reload, loadSnapshot } = useFinance()

  const [fileName, setFileName] = useState('')
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<CsvImportPreview | null>(null)

  const [saving, setSaving] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [duplicateConfirmation, setDuplicateConfirmation] = useState('')
  const [receipt, setReceipt] = useState<TransactionImportReceipt | null>(null)

  const savingLock = useRef(false)

  const attempt = useRef<{
    prepared: PreparedTransactionImport
    token: string
  } | null>(null)

  useEffect(() => {
    if (!attempted || receipt) return

    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', warnBeforeLeaving)

    return () => {
      window.removeEventListener('beforeunload', warnBeforeLeaving)
    }
  }, [attempted, receipt])

  async function readCsv(file: File) {
    if (savingLock.current || attempted || receipt) return

    setDuplicateConfirmation('')
    const id = ++requestId.current

    setFileName(file.name)
    setPreview(null)
    setError('')
    setReading(false)

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a CSV file.')
      return
    }

    if (file.size > CSV_MAX_BYTES) {
      setError('The file exceeds the 128 KB limit.')
      return
    }

    setReading(true)

    try {
      const bytes = await file.arrayBuffer()

      const text = new TextDecoder(
        'utf-8',
        { fatal: true },
      ).decode(bytes)

      if (requestId.current !== id) return

      setPreview(parseTransactionCsv(text))
    } catch {
      if (requestId.current === id) {
        setError('Unable to read this file. Use a UTF-8 encoded CSV.')
      }
    } finally {
      if (requestId.current === id) {
        setReading(false)
      }
    }
  }

  function closePreview() {
    if (savingLock.current) return

    if (attempt.current && !receipt) {
      const confirmed = window.confirm(
        'The import result is not confirmed. Closing will discard the retry request. Some transactions may already be saved. Review your transaction list before importing again.',
      )

      if (!confirmed) return

      reload()
    }

    requestId.current += 1
    onClose()
  }

  const duplicateWarnings = useMemo(
    () => findCsvDuplicates(
      preview?.rows ?? [],
      status === 'ready' ? transactions : [],
    ),
    [preview, transactions, status],
  )

  const warningsByLine = useMemo(
    () => new Map(
      duplicateWarnings.map((warning) => [
        warning.line,
        warning,
      ]),
    ),
    [duplicateWarnings],
  )

  const duplicateKey = JSON.stringify(duplicateWarnings)

  const duplicatesConfirmed =
    duplicateWarnings.length === 0 ||
    duplicateConfirmation === duplicateKey

  const canSave =
    !USE_MOCK_API &&
    !reading &&
    !saving &&
    !receipt &&
    (
      attempted ||
      (
        preview?.canImport === true &&
        status === 'ready' &&
        duplicatesConfirmed
      )
    )

  async function saveImport() {
    if (!canSave || savingLock.current || !preview) return

    savingLock.current = true
    setSaving(true)
    setError('')

    try {
      const token = getAccessToken()

      if (!token) {
        throw new Error('Please sign in before importing.')
      }

      if (!attempt.current) {
        const prepared = prepareTransactionImport(
          preview,
          crypto.randomUUID(),
        )

        attempt.current = { prepared, token }

        setAttempted(true)
      }

      const current = attempt.current

      if (current.token !== token) {
        throw new Error('The account session changed. Review your transactions before starting another import.')
      }

      const result = await importTransactions(current.prepared)

      setReceipt(result)
      attempt.current = null

      reload()

    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'The import could not be confirmed.',
      )
    } finally {
      savingLock.current = false
      setSaving(false)
    }
  }

  const validRows = preview?.rows.flatMap(
    (row) => row.transaction ? [row.transaction] : [],
  ) ?? []

  const invalidCount =
    (preview?.rows.length ?? 0) - validRows.length

  const income = sumMoney(
    validRows.filter((row) => row.type === 'income')
      .map((row) => row.amount),
  )

  const expenses = sumMoney(
    validRows.filter((row) => row.type === 'expense')
      .map((row) => row.amount),
  )

  return (
    <Modal
      open={open}
      onClose={closePreview}
      title="Preview CSV transactions"
      description="Review and validate transactions before importing."
      footer={
        <>
          <Button
            variant="secondary"
            onClick={closePreview}
            disabled={saving}
          >
            {receipt ? 'Done' : 'Close preview'}
          </Button>

          {!receipt && (
            <Button
              disabled={!canSave}
              loading={saving}
              onClick={() => void saveImport()}
            >
              {saving
                ? 'Importing...'
                : attempted
                  ? 'Retry same import'
                  : `Import ${validRows.length} transactions`}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="size-5 text-primary-strong" aria-hidden="true" />
            <p className="font-semibold">CSV file format</p>
          </div>

          <p className="mt-2 text-xs text-muted-foreground break-all">
            date,description,amount,type,category,note
          </p>

          <a
            href={`${import.meta.env.BASE_URL}finwise-transactions-template.csv`}
            download
            className="mt-2 inline-block text-sm font-semibold text-primary-strong hover:underline"
          >
            Download blank CSV template
          </a>

          <p id={helpId} className="mt-2 text-xs text-muted-foreground">
            UTF-8 CSV, INR amounts, up to {CSV_MAX_ROWS} transactions
            and 128 KB. The note column is optional.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={inputId} className="text-sm font-semibold">
            Select CSV file
          </label>

          <input
            id={inputId}
            type="file"
            disabled={saving || attempted || receipt !== null}
            accept=".csv,text/csv"
            aria-describedby={helpId}
            className="block w-full rounded-lg border border-border bg-card p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:font-semibold file:text-primary-foreground"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''

              if (file) void readCsv(file)
            }}
          />
        </div>

        {fileName && (
          <p className="break-all text-xs text-muted-foreground">
            Selected file: {fileName}
          </p>
        )}

        {reading && (
          <p role="status" className="text-sm text-muted-foreground">
            Reading and validating CSV...
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-warning-soft p-3 text-sm text-warning">
            {error}
          </p>
        )}

        {preview?.fileErrors.map((message) => (
          <p key={message} role="alert" className="rounded-lg bg-warning-soft p-3 text-sm text-warning">
            {message}
          </p>
        ))}

        {preview && preview.rows.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3" aria-live="polite">
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Valid rows</p>
                <p className="text-xl font-bold text-primary-strong">
                  {validRows.length}
                </p>
              </div>

              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Invalid rows</p>
                <p className="text-xl font-bold">{invalidCount}</p>
              </div>

              <div className="min-w-0 rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Valid income</p>
                <p className="break-all font-semibold">{money(income)}</p>
              </div>

              <div className="min-w-0 rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Valid expenses</p>
                <p className="break-all font-semibold">{money(expenses)}</p>
              </div>
            </div>

            <p role="status" className="text-sm text-muted-foreground">
              {preview.canImport
                ? 'All rows passed CSV validation.'
                : 'Correct the invalid rows before importing.'}
            </p>

            {!receipt && !attempted && status === 'loading' && (
              <p role="status" className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
                Loading existing transactions for duplicate checks.
                Import will be available when loading completes.
              </p>
            )}

            {!receipt && !attempted && status === 'error' && (
              <div className="flex flex-col items-start gap-3 rounded-lg border border-border p-3">
                <p role="alert" className="text-sm text-destructive">
                  Existing transactions could not be loaded.
                  Retry before importing to complete duplicate checks.
                </p>

                <Button
                  variant="secondary"
                  onClick={loadSnapshot}
                  disabled={saving}
                >
                  Retry duplicate checks
                </Button>
              </div>
            )}

            {!receipt && duplicateWarnings.length > 0 && (
              <div
                role="status"
                className="rounded-lg bg-warning-soft p-3 text-sm text-warning"
              >
                <p className="font-semibold">
                  {duplicateWarnings.length} possible duplicate rows
                </p>
                <p className="mt-1">
                  Review matching transactions carefully.
                  Genuine matching purchases may still be valid.
                  No rows have been removed automatically.
                </p>
              </div>
            )}

            <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
              {preview.rows.map((row) => (
                <li key={row.line} className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">
                    CSV line {row.line}
                  </p>

                  {!receipt && warningsByLine.has(row.line) && (
                    <div className="mt-2 flex flex-col gap-1 rounded-md bg-warning-soft p-2 text-xs text-warning">
                      {warningsByLine.get(row.line)?.matchesExisting && (
                        <p>Possible match with an existing transaction.</p>
                      )}

                      {warningsByLine.get(row.line)?.repeatedInFile && (
                        <p>Matching transaction repeated in this CSV.</p>
                      )}
                    </div>
                  )}

                  {row.transaction ? (
                    <div className="mt-1 flex flex-col gap-1">
                      <p className="break-words text-sm font-semibold">
                        {row.transaction.description}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {row.transaction.date} · {getCategory(row.transaction.category).label}
                      </p>

                      <p className="text-sm font-semibold">
                        {row.transaction.type === 'income' ? 'Income: ' : 'Expense: '}
                        {money(row.transaction.amount)}
                      </p>

                      {row.transaction.note && (
                        <p className="break-words text-xs text-muted-foreground">
                          Note: {row.transaction.note}
                        </p>
                      )}
                    </div>
                  ) : (
                    <ul className="mt-1 flex flex-col gap-1 text-sm text-warning">
                      {row.errors.map((message) => (
                        <li key={message}>{message}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        {!attempted &&
          !receipt &&
          preview?.canImport &&
          duplicateWarnings.length > 0 && (
            <label className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm">
              <input
                type="checkbox"
                checked={duplicatesConfirmed}
                onChange={(event) => {
                  setDuplicateConfirmation(
                    event.target.checked ? duplicateKey : '',
                  )
                }}
              />
              <span>
                I reviewed the possible duplicates and want to import
                all these rows.
              </span>
            </label>
        )}

        {USE_MOCK_API && (
          <p role="status" className="text-sm text-muted-foreground">
            Permanent imports are unavailable in demo mode.
          </p>
        )}

        {saving && (
          <p role="status" className="text-sm text-muted-foreground">
            Saving transactions. Please keep this window open.
          </p>
        )}

        {attempted && !receipt && !saving && (
          <p role="alert" className="rounded-lg bg-warning-soft p-3 text-sm text-warning">
            The import result is not confirmed. Retry the same request
            to avoid adding the same batch twice.
          </p>
        )}

        {receipt && (
          <div role="status" className="rounded-lg border border-primary p-4">
            <p className="font-semibold text-primary-strong">
              {receipt.importedCount} transactions imported successfully.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {receipt.replayed
                ? 'The server confirmed the previously completed import. No additional transactions were created.'
                : 'Your transactions have been saved to your account.'}
            </p>
          </div>
        )}

        {!attempted && !receipt && (
          <p className="text-xs text-muted-foreground">
            No transactions have been saved yet.
          </p>
        )}
      </div>
    </Modal>
  )
}
