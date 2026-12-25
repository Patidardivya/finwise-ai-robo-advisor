import { Pencil, Trash2 } from 'lucide-react'
import type { Transaction } from '@/types/finance'
import { getCategory } from '@/data/categories'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { CategoryIcon } from '@/components/common/CategoryIcon'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { formatDate } from '@/utils/format'
import { cn } from '@/utils/cn'

interface TransactionListProps {
  transactions: Transaction[]
  onEdit?: (t: Transaction) => void
  onDelete?: (t: Transaction) => void
  dense?: boolean
}

function Amount({ t }: { t: Transaction }) {
  const { money } = usePreferences()
  const income = t.type === 'income'
  return (
    <span className={cn('tabular font-mono text-sm font-semibold whitespace-nowrap', income ? 'text-primary-strong' : 'text-foreground')}>
      <span className="sr-only">{income ? 'Income' : 'Expense'} </span>
      {income ? '+' : '−'}
      {money(t.amount)}
    </span>
  )
}

function Actions({ t, onEdit, onDelete }: { t: Transaction } & Pick<TransactionListProps, 'onEdit' | 'onDelete'>) {
  if (!onEdit && !onDelete) return null
  return (
    <div className="flex items-center gap-1">
      {onEdit && (
        <Button variant="ghost" size="icon-sm" onClick={() => onEdit(t)} aria-label={`Edit ${t.description}`}>
          <Pencil />
        </Button>
      )}
      {onDelete && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onDelete(t)}
          aria-label={`Delete ${t.description}`}
          className="hover:bg-destructive-soft hover:text-destructive"
        >
          <Trash2 />
        </Button>
      )}
    </div>
  )
}

/** Card-style list on small screens, table on medium screens and up. */
export function TransactionList({ transactions, onEdit, onDelete, dense = false }: TransactionListProps) {
  const hasActions = Boolean(onEdit || onDelete)

  if (dense) {
    return (
      <ul className="flex flex-col">
        {transactions.map((t) => (
          <li key={t.id} className="flex items-center gap-3 border-b border-border py-3 last:border-0">
            <CategoryIcon category={t.category} type={t.type} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold">{t.description}</span>
              <span className="text-xs text-muted-foreground">
                {getCategory(t.category).label} · {formatDate(t.date)}
              </span>
            </div>
            <Amount t={t} />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <>
      <ul className="flex flex-col md:hidden">
        {transactions.map((t) => (
          <li key={t.id} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
            <CategoryIcon category={t.category} type={t.type} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-semibold">{t.description}</span>
              <span className="text-xs text-muted-foreground">
                {getCategory(t.category).label} · {formatDate(t.date, 'long')}
              </span>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Amount t={t} />
              <Actions t={t} onEdit={onEdit} onDelete={onDelete} />
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Transactions</caption>
          <thead>
            <tr className="border-b border-border text-xs font-semibold text-muted-foreground">
              <th scope="col" className="px-5 py-3 font-semibold">Description</th>
              <th scope="col" className="px-5 py-3 font-semibold">Category</th>
              <th scope="col" className="px-5 py-3 font-semibold">Date</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Amount</th>
              {hasActions && (
                <th scope="col" className="w-24 px-5 py-3 text-right font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {transactions.map((t) => (
              <tr key={t.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/40">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <CategoryIcon category={t.category} type={t.type} size="sm" />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">{t.description}</span>
                      {t.note && <span className="truncate text-xs text-muted-foreground">{t.note}</span>}
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3">
                  <Badge tone={t.type === 'income' ? 'primary' : 'neutral'}>{getCategory(t.category).label}</Badge>
                </td>
                <td className="px-5 py-3 whitespace-nowrap text-muted-foreground">{formatDate(t.date, 'long')}</td>
                <td className="px-5 py-3 text-right">
                  <Amount t={t} />
                </td>
                {hasActions && (
                  <td className="px-5 py-3">
                    <div className="flex justify-end">
                      <Actions t={t} onEdit={onEdit} onDelete={onDelete} />
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
