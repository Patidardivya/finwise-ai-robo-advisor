import { useState, type FormEvent } from 'react'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import type { CategoryId, Transaction, TransactionInput, TransactionType } from '@/types/finance'
import { categoriesFor } from '@/data/categories'
import { useFinance } from '@/hooks/FinanceProvider'
import { Modal } from '@/components/common/Modal'
import { Button } from '@/components/common/Button'
import { Field, Input, Select, Textarea } from '@/components/common/FormField'
import { Segmented } from '@/components/common/Controls'
import { useToast } from '@/components/common/Toast'
import { isValidISODate, todayISO } from '@/utils/format'
import { parseAmount } from '@/utils/validation'
import { getErrorMessage } from '@/utils/errors'
import { USE_MOCK_API } from '@/services/apiClient'

interface FormState {
  type: TransactionType
  description: string
  amount: string
  category: CategoryId
  date: string
  note: string
}

type Errors = Partial<Record<keyof FormState, string>>

function initialState(t?: Transaction | null): FormState {
  return t
    ? { type: t.type, description: t.description, amount: String(t.amount), category: t.category, date: t.date, note: t.note ?? '' }
    : { type: 'expense', description: '', amount: '', category: 'groceries', date: todayISO(), note: '' }
}

function validate(f: FormState): Errors {
  const errors: Errors = {}
  const description = f.description.trim()
  if (!description) errors.description = 'Add a short description.'
  else if (description.length > 80) errors.description = 'Keep the description under 80 characters.'
  const amount = parseAmount(f.amount)
  if (amount === null) errors.amount = 'Enter an amount greater than 0, with up to 2 decimals.'
  else if (amount > 1_000_000) errors.amount = 'Amounts above 1,000,000 aren’t supported in the prototype.'
  if (!isValidISODate(f.date)) errors.date = 'Choose a valid date.'
  else if (f.date > todayISO()) errors.date = 'The date can’t be in the future.'
  if (!categoriesFor(f.type).some((c) => c.id === f.category)) errors.category = 'Choose a category.'
  if (f.note.length > 200) errors.note = 'Keep notes under 200 characters.'
  return errors
}

interface Props {
  open: boolean
  onClose: () => void
  transaction?: Transaction | null
}

export function TransactionFormModal(props: Props) {
  // Remount the form each time it opens so it starts from fresh values.
  return props.open ? <TransactionForm key={props.transaction?.id ?? 'new'} {...props} /> : null
}

function TransactionForm({ open, onClose, transaction }: Props) {
  const { addTransaction, updateTransaction } = useFinance()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(() => initialState(transaction))
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const isEdit = Boolean(transaction)

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  function changeType(type: TransactionType) {
    setForm((f) => ({ ...f, type, category: categoriesFor(type)[0].id }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return
    const input: TransactionInput = {
      type: form.type,
      description: form.description.trim(),
      amount: parseAmount(form.amount) ?? 0,
      category: form.category,
      date: form.date,
      note: form.note.trim() || undefined,
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      if (transaction) await updateTransaction(transaction.id, input)
      else await addTransaction(input)
      notify(isEdit ? 'Transaction updated' : 'Transaction added')
      onClose()
    } catch (reason) {
      setSubmitError(getErrorMessage(reason, 'This transaction could not be saved. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit transaction' : 'Add transaction'}
      description={
        USE_MOCK_API
          ? 'Changes affect in-memory sample data for this session; refreshing restores the original demo records.'
          : 'The finance API contract is not connected, so this change cannot be saved yet.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="transaction-form" loading={submitting}>
            {isEdit ? 'Save changes' : 'Add transaction'}
          </Button>
        </>
      }
    >
      <form id="transaction-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Segmented
          label="Transaction type"
          value={form.type}
          onChange={changeType}
          className="w-full"
          options={[
            { value: 'expense', label: 'Expense', icon: <ArrowUpRight aria-hidden="true" /> },
            { value: 'income', label: 'Income', icon: <ArrowDownLeft aria-hidden="true" /> },
          ]}
        />
        <Field label="Description" error={errors.description}>
          <Input value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="e.g. Weekly groceries" maxLength={100} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (INR)" error={errors.amount}>
            <Input inputMode="decimal" value={form.amount} onChange={(e) => set('amount', e.target.value)} placeholder="0.00" className="font-mono" />
          </Field>
          <Field label="Date" error={errors.date}>
            <Input type="date" value={form.date} max={todayISO()} onChange={(e) => set('date', e.target.value)} />
          </Field>
        </div>
        <Field label="Category" error={errors.category}>
          <Select value={form.category} onChange={(e) => set('category', e.target.value as CategoryId)}>
            {categoriesFor(form.type).map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Note" optional error={errors.note}>
          <Textarea value={form.note} onChange={(e) => set('note', e.target.value)} rows={2} maxLength={220} />
        </Field>
        {submitError && (
          <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm font-medium text-destructive">
            {submitError}
          </p>
        )}
      </form>
    </Modal>
  )
}
