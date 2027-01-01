import { useState, type FormEvent } from 'react'
import type { SavingsGoal } from '@/types/finance'
import { useFinance } from '@/hooks/FinanceProvider'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { Modal } from '@/components/common/Modal'
import { Button } from '@/components/common/Button'
import { Field, Input } from '@/components/common/FormField'
import { useToast } from '@/components/common/Toast'
import { monthsUntil } from '@/utils/finance'
import { isValidISODate, todayISO } from '@/utils/format'
import { addMoney, divideMoney, subtractMoney } from '@/utils/money'
import { parseAmount, parseAmountOrZero } from '@/utils/validation'
import { getErrorMessage } from '@/utils/errors'

interface GoalFormProps {
  open: boolean
  onClose: () => void
  goal?: SavingsGoal | null
}

export function GoalFormModal(props: GoalFormProps) {
  return props.open ? <GoalForm key={props.goal?.id ?? 'new'} {...props} /> : null
}

function GoalForm({ open, onClose, goal }: GoalFormProps) {
  const { saveGoal } = useFinance()
  const { baseMoney: money } = usePreferences()
  const { notify } = useToast()
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(goal ? String(goal.targetAmount) : '')
  const [saved, setSaved] = useState(goal ? String(goal.savedAmount) : '0')
  const [date, setDate] = useState(goal?.targetDate ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const targetValue = parseAmount(target)
  const savedValue = parseAmountOrZero(saved)
  const months = isValidISODate(date) && date > todayISO() ? monthsUntil(todayISO(), date) : 0
  const preview =
    targetValue !== null && savedValue !== null && months > 0 && savedValue < targetValue
      ? divideMoney(subtractMoney(targetValue, savedValue), months, 'up')
      : null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!name.trim()) found.name = 'Give your goal a name.'
    else if (name.trim().length > 60) found.name = 'Keep the name under 60 characters.'
    if (targetValue === null) found.target = 'Enter a target greater than 0.'
    else if (targetValue > 10_000_000) found.target = 'Targets above 10,000,000 aren’t supported in the prototype.'
    if (savedValue === null) found.saved = 'Enter 0 or a positive amount.'
    else if (targetValue !== null && savedValue > targetValue) found.saved = 'Saved amount can’t exceed the target.'
    if (!date || !isValidISODate(date)) found.date = 'Choose a valid target date.'
    else if (date <= todayISO()) found.date = 'Choose a date in the future.'
    setErrors(found)
    if (Object.keys(found).length || targetValue === null || savedValue === null) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      await saveGoal({ name: name.trim(), targetAmount: targetValue, savedAmount: savedValue, targetDate: date }, goal ?? undefined)
      notify(goal ? 'Goal updated' : 'Goal created')
      onClose()
    } catch (reason) {
      setSubmitError(getErrorMessage(reason, 'This savings goal could not be saved. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? 'Edit savings goal' : 'Create a savings goal'}
      description="Set a target and a date. We’ll show the monthly amount needed to get there."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="goal-form" loading={submitting}>
            {goal ? 'Save changes' : 'Create goal'}
          </Button>
        </>
      }
    >
      <form id="goal-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {submitError && <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive">{submitError}</p>}
        <Field label="Goal name" error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Emergency fund" maxLength={70} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Target amount (INR)" error={errors.target}>
            <Input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0.00" className="font-mono" />
          </Field>
          <Field label="Already saved (INR)" error={errors.saved}>
            <Input inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="0.00" className="font-mono" />
          </Field>
        </div>
        <Field label="Target date" error={errors.date}>
          <Input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <div className="rounded-xl border border-dashed border-border bg-muted/50 p-4 text-sm" aria-live="polite">
          <p className="font-semibold">Monthly amount needed</p>
          {preview !== null ? (
            <p className="mt-1 leading-relaxed text-muted-foreground">
              ({money(targetValue ?? 0)} − {money(savedValue ?? 0)}) ÷ {months} month{months === 1 ? '' : 's'} ={' '}
              <strong className="tabular font-mono text-foreground">{money(preview)}</strong> per month
            </p>
          ) : (
            <p className="mt-1 text-muted-foreground">Fill in the amounts and a future date to see the calculation.</p>
          )}
        </div>
      </form>
    </Modal>
  )
}

interface ContributionProps {
  open: boolean
  onClose: () => void
  goal: SavingsGoal | null
}

export function ContributionModal(props: ContributionProps) {
  return props.open && props.goal ? <ContributionForm key={props.goal.id} {...props} goal={props.goal} /> : null
}

function ContributionForm({ open, onClose, goal }: ContributionProps & { goal: SavingsGoal }) {
  const { addContribution } = useFinance()
  const { baseMoney: money } = usePreferences()
  const { notify } = useToast()
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayISO())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const remaining = Math.max(0, subtractMoney(goal.targetAmount, goal.savedAmount))
  const value = parseAmount(amount)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (value === null) found.amount = 'Enter an amount greater than 0.'
    else if (value > remaining) found.amount = `That’s more than the ${money(remaining)} remaining.`
    if (!date || !isValidISODate(date)) found.date = 'Choose a valid date.'
    else if (date > todayISO()) found.date = 'The date can’t be in the future.'
    setErrors(found)
    if (Object.keys(found).length || value === null) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      await addContribution(goal.id, value, date)
      notify(`Added ${money(value)} to ${goal.name}`)
      onClose()
    } catch (reason) {
      setSubmitError(getErrorMessage(reason, 'This contribution could not be added. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Contribute to ${goal.name}`}
      description={`${money(remaining)} remaining to reach your target.`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="contribution-form" loading={submitting}>
            Add contribution
          </Button>
        </>
      }
    >
      <form id="contribution-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {submitError && <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive">{submitError}</p>}
        <Field label="Amount (INR)" error={errors.amount}>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="font-mono" autoFocus />
        </Field>
        <Field label="Date" error={errors.date}>
          <Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {value !== null && value <= remaining && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            New total: {money(goal.savedAmount)} + {money(value)} ={' '}
            <strong className="tabular font-mono text-foreground">{money(addMoney(goal.savedAmount, value))}</strong>
          </p>
        )}
      </form>
    </Modal>
  )
}
