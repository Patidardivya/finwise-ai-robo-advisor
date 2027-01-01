import { useState, type FormEvent } from 'react'
import type { Budget, CategoryId } from '@/types/finance'
import { EXPENSE_CATEGORIES } from '@/data/categories'
import { useFinance } from '@/hooks/FinanceProvider'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { Modal } from '@/components/common/Modal'
import { Button } from '@/components/common/Button'
import { Field, Input, Select } from '@/components/common/FormField'
import { useToast } from '@/components/common/Toast'
import { parseAmount } from '@/utils/validation'
import { getErrorMessage } from '@/utils/errors'

interface Props {
  open: boolean
  onClose: () => void
  budget?: Budget | null
  /** Average monthly spend per category, used as a helpful hint. */
  averages: Partial<Record<CategoryId, number>>
}

export function BudgetFormModal(props: Props) {
  return props.open ? <BudgetForm key={props.budget?.id ?? 'new'} {...props} /> : null
}

function BudgetForm({ open, onClose, budget, averages }: Props) {
  const { budgets, saveBudget } = useFinance()
  const { baseMoney: money } = usePreferences()
  const { notify } = useToast()
  const used = new Set(budgets.filter((b) => b.id !== budget?.id).map((b) => b.category))
  const available = EXPENSE_CATEGORIES.filter((c) => !used.has(c.id))
  const [category, setCategory] = useState<CategoryId | ''>(budget?.category ?? available[0]?.id ?? '')
  const [limit, setLimit] = useState(budget ? String(budget.limit) : '')
  const [errors, setErrors] = useState<{ category?: string; limit?: string }>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const average = category ? averages[category] : undefined

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const amount = parseAmount(limit)
    const found: typeof errors = {}
    if (!category) found.category = 'Choose a category.'
    if (amount === null) found.limit = 'Enter a monthly limit greater than 0.'
    else if (amount > 100_000) found.limit = 'Monthly limits above 100,000 aren’t supported in the prototype.'
    setErrors(found)
    if (Object.keys(found).length || !category || amount === null) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      await saveBudget({ category, limit: amount }, budget?.id)
      notify(budget ? 'Budget updated' : 'Budget created')
      onClose()
    } catch (reason) {
      setSubmitError(getErrorMessage(reason, 'This budget could not be saved. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={budget ? 'Edit budget' : 'Create a budget'}
      description="A budget is a plan you set for yourself — adjust it any time."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="budget-form" loading={submitting} disabled={!available.length}>
            {budget ? 'Save changes' : 'Create budget'}
          </Button>
        </>
      }
    >
      {available.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">Every expense category already has a budget. Edit an existing one instead.</p>
      ) : (
        <form id="budget-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          {submitError && <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive">{submitError}</p>}
          <Field label="Category" error={errors.category}>
            <Select value={category} onChange={(e) => setCategory(e.target.value as CategoryId)} disabled={Boolean(budget)}>
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Monthly limit (INR)"
            error={errors.limit}
            hint={average !== undefined ? `Your 6-month average for this category is ${money(average)}.` : undefined}
          >
            <Input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="0.00" className="font-mono" autoFocus />
          </Field>
        </form>
      )}
    </Modal>
  )
}
