import { USE_MOCK_API } from '@/services/apiClient'
import { todayISO } from '@/utils/format'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { financeService } from '@/services/financeService'
import type { AsyncStatus } from '@/types/app'
import type {
  BudgetInput,
  FinanceSnapshot,
  SavingsGoal,
  SavingsGoalInput,
  TransactionInput,
} from '@/types/finance'
import { latestMonth } from '@/utils/finance'
import { addMoney } from '@/utils/money'

interface FinanceContextValue extends FinanceSnapshot {
  status: AsyncStatus
  loadError: string | null
  transactionRevision: number
  /** Most recent month in the data; treated as "this month" in the prototype. */
  currentMonth: string
  reload: () => void
  loadSnapshot: () => void
  addTransaction: (input: TransactionInput) => Promise<void>
  updateTransaction: (id: string, input: TransactionInput) => Promise<void>
  deleteTransaction: (id: string) => Promise<void>
  saveBudget: (input: BudgetInput, id?: string) => Promise<void>
  deleteBudget: (id: string) => Promise<void>
  saveGoal: (input: SavingsGoalInput, existing?: SavingsGoal) => Promise<void>
  deleteGoal: (id: string) => Promise<void>
  addContribution: (goalId: string, amount: number, date: string) => Promise<void>
}

const EMPTY: FinanceSnapshot = { transactions: [], budgets: [], goals: [] }
const FinanceContext = createContext<FinanceContextValue | null>(null)

export function FinanceProvider({
  children,
  deferSnapshot = false,
}: {
  children: ReactNode
  deferSnapshot?: boolean
}) {
  const [data, setData] = useState<FinanceSnapshot>(EMPTY)
  const [status, setStatus] = useState<AsyncStatus>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadKey, setLoadKey] = useState(0)
  const [transactionRevision, setTransactionRevision] = useState(0)

  useEffect(() => {
    if (deferSnapshot && !USE_MOCK_API && loadKey === 0) {
      return
    }

    let cancelled = false
    financeService
      .getSnapshot()
      .then((snapshot) => {
        if (cancelled) return
        setData(snapshot)
        setLoadError(null)
        setStatus('ready')
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setLoadError(reason instanceof Error ? reason.message : 'The finance service returned an unexpected error.')
        setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [loadKey, deferSnapshot])

  const loadSnapshot = useCallback(() => {
    setLoadError(null)
    setStatus('loading')
    setLoadKey((k) => k + 1)
  }, [])

  const reload = useCallback(() => {
    loadSnapshot()
    setTransactionRevision((value) => value + 1)
  }, [loadSnapshot])

  const addTransaction = useCallback(async (input: TransactionInput) => {
    const created = await financeService.createTransaction(input)
    setTransactionRevision((value) => value + 1)
    setData((d) => ({
      ...d,
      transactions: [created, ...d.transactions].sort((a, b) => b.date.localeCompare(a.date)),
    }))
  }, [])

  const updateTransaction = useCallback(async (id: string, input: TransactionInput) => {
    const updated = await financeService.updateTransaction(id, input)
    setTransactionRevision((value) => value + 1)
    setData((d) => ({
      ...d,
      transactions: d.transactions.map((t) => (t.id === id ? updated : t)).sort((a, b) => b.date.localeCompare(a.date)),
    }))
  }, [])

  const deleteTransaction = useCallback(async (id: string) => {
    await financeService.deleteTransaction(id)
    setTransactionRevision((value) => value + 1)
    setData((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) }))
  }, [])

  const saveBudget = useCallback(async (input: BudgetInput, id?: string) => {
    const saved = await financeService.saveBudget(input, id)
    setData((d) => ({
      ...d,
      budgets: id ? d.budgets.map((b) => (b.id === id ? saved : b)) : [...d.budgets, saved],
    }))
  }, [])

  const deleteBudget = useCallback(async (id: string) => {
    await financeService.deleteBudget(id)
    setData((d) => ({ ...d, budgets: d.budgets.filter((b) => b.id !== id) }))
  }, [])

  const saveGoal = useCallback(async (input: SavingsGoalInput, existing?: SavingsGoal) => {
    const saved = await financeService.saveGoal(input, existing)
    setData((d) => ({
      ...d,
      goals: existing ? d.goals.map((g) => (g.id === existing.id ? saved : g)) : [...d.goals, saved],
    }))
  }, [])

  const deleteGoal = useCallback(async (id: string) => {
    await financeService.deleteGoal(id)
    setData((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) }))
  }, [])

  const addContribution = useCallback(async (goalId: string, amount: number, date: string) => {
    const contribution = await financeService.addContribution(goalId, amount, date)
    setData((d) => ({
      ...d,
      goals: d.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              savedAmount: addMoney(g.savedAmount, amount),
              contributions: [contribution, ...g.contributions],
            }
          : g,
      ),
    }))
  }, [])

  const value = useMemo<FinanceContextValue>(
    () => ({
      ...data,
      status,
      loadError,
      transactionRevision,
      currentMonth: USE_MOCK_API ? latestMonth(data.transactions) : todayISO().slice(0, 7),
      reload,
      loadSnapshot,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      saveBudget,
      deleteBudget,
      saveGoal,
      deleteGoal,
      addContribution,
    }),
    [data, status, loadError, transactionRevision, reload, loadSnapshot, addTransaction, updateTransaction, deleteTransaction, saveBudget, deleteBudget, saveGoal, deleteGoal, addContribution],
  )

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
}

export function useFinance() {
  const ctx = useContext(FinanceContext)
  if (!ctx) throw new Error('useFinance must be used inside <FinanceProvider>')
  return ctx
}
