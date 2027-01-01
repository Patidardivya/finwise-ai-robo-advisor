import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { FilterX, Plus, Search, SearchX } from 'lucide-react'
import type { CategoryId, Transaction } from '@/types/finance'
import { CATEGORIES } from '@/data/categories'
import { useFinance } from '@/hooks/FinanceProvider'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { DataGate } from '@/components/common/DataGate'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/common/Card'
import { Button } from '@/components/common/Button'
import { Input, Select } from '@/components/common/FormField'
import { EmptyState } from '@/components/common/States'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useToast } from '@/components/common/Toast'
import { TransactionList } from '@/components/transactions/TransactionList'
import { TransactionFormModal } from '@/components/transactions/TransactionFormModal'
import { TransactionCsvModal } from '@/components/transactions/TransactionCsvModal'
import { sumMoney } from '@/utils/money'
import { useTransactionPages } from '@/hooks/useTransactionPages'
import { USE_MOCK_API } from '@/services/apiClient'
import { TRANSACTION_PAGE_SIZE } from '@/utils/transactionPages'

type TypeFilter = 'all' | 'income' | 'expense'

export default function TransactionsPage() {
  const { loadSnapshot } = useFinance()
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [csvOpen, setCsvOpen] = useState(false)

  function openCsv() {
    if (!USE_MOCK_API) loadSnapshot()
    setCsvOpen(true)
  }

  function openNew() {
    setEditing(null)
    setFormOpen(true)
  }

  return (
    <div className="flex flex-col gap-6 animate-rise">
      <PageHeader
        title="Transactions"
        description="Search, filter and manage every income and expense entry."
        actions={
          <>
            <Button variant="secondary" onClick={openCsv}>
              Import CSV
            </Button>

            <Button onClick={openNew}>
              <Plus aria-hidden="true" />
              Add transaction
            </Button>
          </>
        }
      />
      {USE_MOCK_API ? (
        <DataGate>
          <TransactionsBody
            onEdit={(t) => {
              setEditing(t)
              setFormOpen(true)
            }}
            onAdd={openNew}
          />
        </DataGate>
      ) : (
        <TransactionsBody
          onEdit={(t) => {
            setEditing(t)
            setFormOpen(true)
          }}
          onAdd={openNew}
        />
      )}
      <TransactionFormModal open={formOpen} transaction={editing} onClose={() => setFormOpen(false)} />
      {csvOpen && (
        <TransactionCsvModal
          open={csvOpen}
          onClose={() => setCsvOpen(false)}
        />
      )}
    </div>
  )
}

function TransactionsBody({ onEdit, onAdd }: { onEdit: (t: Transaction) => void; onAdd: () => void }) {
  const { transactions, transactionRevision, deleteTransaction } = useFinance()
  const { money } = usePreferences()
  const { notify } = useToast()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [type, setType] = useState<TypeFilter>('all')
  const [category, setCategory] = useState<CategoryId | 'all'>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [deleting, setDeleting] = useState<Transaction | null>(null)

  const [pageSize, setPageSize] = useState(
    TRANSACTION_PAGE_SIZE,
  )

  const remoteQuery = useMemo(() => ({
    limit: pageSize,
    q: query,
    type: type === 'all' ? undefined : type,
    category: category === 'all' ? undefined : category,
    from: from || undefined,
    to: to || undefined,
  }), [pageSize, query, type, category, from, to])

  const pagination = useTransactionPages(
    remoteQuery,
    transactionRevision,
    !USE_MOCK_API,
  )

  const filtered = useMemo(() => {
    if (!USE_MOCK_API) return []
    const q = query.trim().toLowerCase()
    return transactions.filter(
      (t) =>
        (type === 'all' || t.type === type) &&
        (category === 'all' || t.category === category) &&
        (!from || t.date >= from) &&
        (!to || t.date <= to) &&
        (!q || t.description.toLowerCase().includes(q) || (t.note ?? '').toLowerCase().includes(q)),
    )
  }, [transactions, query, type, category, from, to])

  const localTotals = useMemo(
    () => ({
      income: sumMoney(filtered.filter((t) => t.type === 'income').map((t) => t.amount)),
      expenses: sumMoney(filtered.filter((t) => t.type === 'expense').map((t) => t.amount)),
    }),
    [filtered],
  )

  const visibleTransactions = USE_MOCK_API
    ? filtered
    : pagination.page?.transactions ?? []

  const totals = USE_MOCK_API
    ? localTotals
    : pagination.page?.totals

  const matchingCount = USE_MOCK_API
    ? filtered.length
    : pagination.page?.matchingCount

  const totalCount = USE_MOCK_API
    ? transactions.length
    : pagination.page?.totalCount

  const hasFilters = query || type !== 'all' || category !== 'all' || from || to

  function setQuery(value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set('q', value)
    else next.delete('q')
    setParams(next, { replace: true })
  }

  function clearFilters() {
    setQuery('')
    setType('all')
    setCategory('all')
    setFrom('')
    setTo('')
  }

  if (
    USE_MOCK_API
      ? transactions.length === 0
      : pagination.page?.totalCount === 0
  ) {
    return (
      <Card>
        <EmptyState
          icon={<Plus />}
          title="No transactions yet"
          description="Record your first income or expense to start seeing your cash flow."
          action={<Button onClick={onAdd}>Add transaction</Button>}
        />
      </Card>
    )
  }

  return (
    <>
      <Card className="gap-4 p-4 md:p-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
          <label className="relative flex items-center md:col-span-2 xl:col-span-1">
            <span className="sr-only">Search transactions</span>
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <Input type="search" maxLength={100} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search description or note" className="pl-9" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="sr-only">Type</span>
            <Select value={type} onChange={(e) => {
              setType(e.target.value as TypeFilter)
              setCategory('all')
            }}>
              <option value="all">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expenses</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="sr-only">Category</span>
            <Select value={category} onChange={(e) => setCategory(e.target.value as CategoryId | 'all')}>
              <option value="all">All categories</option>
              {CATEGORIES.filter((c) => type === 'all' || c.type === type).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="sr-only">From date</span>
            <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="sr-only">To date</span>
            <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground" aria-live="polite">
            {totals ? (
              <>
                <span className="font-semibold text-foreground">
                  {matchingCount}
                </span>
                {' of '}{totalCount} transactions
                {' · '}
                <span className="font-mono text-primary-strong">
                  +{money(totals.income)}
                </span>
                {' · '}
                <span className="font-mono text-foreground">
                  {money(-totals.expenses)}
                </span>
              </>
            ) : pagination.loading ? (
              'Loading matching transactions...'
            ) : (
              'Transaction totals unavailable'
            )}
          </p>

          {!USE_MOCK_API && (
            <label className="flex items-center gap-2">
              <span>Rows per page</span>

              <Select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-9 w-24"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </Select>
            </label>
          )}
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <FilterX aria-hidden="true" />
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {!USE_MOCK_API && pagination.error ? (
          <div className="flex flex-col items-start gap-3 p-6">
            <p role="alert" className="text-sm text-destructive">
              {pagination.error}
            </p>

            <Button variant="secondary" onClick={pagination.retry}>
              Retry
            </Button>
          </div>
        ) : !USE_MOCK_API && pagination.loading ? (
          <p role="status" className="p-6 text-sm text-muted-foreground">
            Loading transactions...
          </p>
        ) : visibleTransactions.length ? (
          <TransactionList
            transactions={visibleTransactions}
            onEdit={onEdit}
            onDelete={setDeleting}
          />
        ) : (
          <EmptyState
            icon={<SearchX />}
            title="No matching transactions"
            description="Try a different search term or widen the filters."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        )}
      </Card>

      {!USE_MOCK_API && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Page {pagination.pageNumber}
            {pagination.page && (
              <> · {visibleTransactions.length} transactions shown</>
            )}
          </p>

          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={!pagination.hasPrevious || pagination.loading}
              onClick={pagination.previous}
            >
              Previous
            </Button>

            <Button
              variant="secondary"
              disabled={!pagination.hasNext || pagination.loading}
              onClick={pagination.next}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this transaction?"
        description={deleting ? `“${deleting.description}” for ${money(deleting.amount)} will be removed. This can’t be undone.` : ''}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await deleteTransaction(deleting.id)
          notify('Transaction deleted')
          setDeleting(null)
        }}
      />
    </>
  )
}
