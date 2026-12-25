/** Finance service boundary. API operations stay unwired until their contract is agreed. */
import { createMockSnapshot } from '@/data/mockData'
import type {
  Budget,
  BudgetInput,
  Contribution,
  FinanceSnapshot,
  SavingsGoal,
  SavingsGoalInput,
  Transaction,
  TransactionInput,
} from '@/types/finance'
import { createId } from '@/utils/cn'
import { todayISO } from '@/utils/format'
import { ApiContractNotConfiguredError, USE_MOCK_API, mockDelay } from './apiClient'

export interface FinanceService {
  getSnapshot(): Promise<FinanceSnapshot>
  createTransaction(input: TransactionInput): Promise<Transaction>
  updateTransaction(id: string, input: TransactionInput): Promise<Transaction>
  deleteTransaction(id: string): Promise<void>
  saveBudget(input: BudgetInput, id?: string): Promise<Budget>
  deleteBudget(id: string): Promise<void>
  saveGoal(input: SavingsGoalInput, existing?: SavingsGoal): Promise<SavingsGoal>
  deleteGoal(id: string): Promise<void>
  addContribution(goalId: string, amount: number, date: string): Promise<Contribution>
}

function apiNotWired<T>(operation: string): Promise<T> {
  return Promise.reject(
    new ApiContractNotConfiguredError(
      `${operation} is unavailable: the Express API base URL is configured, but the finance API contract has not been agreed and wired into this frontend.`,
    ),
  )
}

export const financeService: FinanceService = {
  getSnapshot(): Promise<FinanceSnapshot> {
    if (USE_MOCK_API) return mockDelay(createMockSnapshot(), 700)
    return apiNotWired('Loading financial data')
  },

  createTransaction(input: TransactionInput): Promise<Transaction> {
    if (USE_MOCK_API) return mockDelay({ ...input, id: createId('tx') })
    return apiNotWired('Creating a transaction')
  },

  updateTransaction(id: string, input: TransactionInput): Promise<Transaction> {
    if (USE_MOCK_API) return mockDelay({ ...input, id })
    return apiNotWired('Updating a transaction')
  },

  deleteTransaction(_id: string): Promise<void> {
    if (USE_MOCK_API) return mockDelay(undefined, 300)
    return apiNotWired('Deleting a transaction')
  },

  saveBudget(input: BudgetInput, id?: string): Promise<Budget> {
    if (USE_MOCK_API) return mockDelay({ ...input, id: id ?? createId('bd') })
    return apiNotWired(id ? 'Updating a budget' : 'Creating a budget')
  },

  deleteBudget(_id: string): Promise<void> {
    if (USE_MOCK_API) return mockDelay(undefined, 300)
    return apiNotWired('Deleting a budget')
  },

  saveGoal(input: SavingsGoalInput, existing?: SavingsGoal): Promise<SavingsGoal> {
    if (USE_MOCK_API) {
      const goal: SavingsGoal = existing
        ? { ...existing, ...input }
        : { ...input, id: createId('goal'), createdAt: todayISO(), contributions: [] }
      return mockDelay(goal)
    }
    return apiNotWired(existing ? 'Updating a savings goal' : 'Creating a savings goal')
  },

  deleteGoal(_id: string): Promise<void> {
    if (USE_MOCK_API) return mockDelay(undefined, 300)
    return apiNotWired('Deleting a savings goal')
  },

  addContribution(_goalId: string, amount: number, date: string): Promise<Contribution> {
    if (USE_MOCK_API) return mockDelay({ id: createId('c'), amount, date })
    return apiNotWired('Adding a savings contribution')
  },
}
