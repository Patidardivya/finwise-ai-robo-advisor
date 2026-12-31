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

type TypeFilter = 'all' | 'income' | 'expense'

export default function TransactionsPage() {
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [csvOpen, setCsvOpen] = useState(false)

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
            <Button variant="secondary" onClick={() => setCsvOpen(true)}>
              Import CSV
            </Button>

            <Button onClick={openNew}>
              <Plus aria-hidden="true" />
              Add transaction
            </Button>
          </>
        }
      />
      <DataGate>
        <TransactionsBody
          onEdit={(t) => {
            setEditing(t)
            setFormOpen(true)
          }}
          onAdd={openNew}
        />
      </DataGate>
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
  const { transactions, deleteTransaction } = useFinance()
  const { money } = usePreferences()
  const { notify } = useToast()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [type, setType] = useState<TypeFilter>('all')
  const [category, setCategory] = useState<CategoryId | 'all'>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [deleting, setDeleting] = useState<Transaction | null>(null)

  const filtered = useMemo(() => {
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

  const totals = useMemo(
    () => ({
      income: sumMoney(filtered.filter((t) => t.type === 'income').map((t) => t.amount)),
      expense: sumMoney(filtered.filter((t) => t.type === 'expense').map((t) => t.amount)),
    }),
    [filtered],
  )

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

  if (!transactions.length) {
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
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search description or note" className="pl-9" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="sr-only">Type</span>
            <Select value={type} onChange={(e) => setType(e.target.value as TypeFilter)}>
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
            <span className="font-semibold text-foreground">{filtered.length}</span> of {transactions.length} transactions ·{' '}
            <span className="tabular font-mono text-primary-strong">+{money(totals.income)}</span> ·{' '}
            <span className="tabular font-mono text-foreground">−{money(totals.expense)}</span>
          </p>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <FilterX aria-hidden="true" />
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length ? (
          <TransactionList transactions={filtered} onEdit={onEdit} onDelete={setDeleting} />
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
