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

import type {
  FinanceSnapshotDto,
  TransactionDto,
  TransactionWriteDto,
  BudgetDto,
  SavingsGoalDto,
  ContributionDto,
} from '@/types/api'

import { createId } from '@/utils/cn'
import { todayISO } from '@/utils/format'
import { rupeesToPaise, paiseToRupees } from '@/utils/money'

import {
  USE_MOCK_API,
  mockDelay,
  request,
  requestNoContent,
} from './apiClient'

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

function requireInr(currency: string) {
  if (currency !== 'INR') {
    throw new Error('Unsupported currency returned by backend')
  }
}

function transactionFromDto(dto: TransactionDto): Transaction {
  const { amountPaise, currency, ...transaction } = dto

  requireInr(currency)

  return {
    ...transaction,
    amount: paiseToRupees(amountPaise),
  }
}

function transactionToDto(input: TransactionInput): TransactionWriteDto {
  const { amount, ...transaction } = input

  return {
    ...transaction,
    amountPaise: rupeesToPaise(amount),
    currency: 'INR',
  }
}

function budgetFromDto(dto: BudgetDto): Budget {
  const { limitPaise, currency, ...budget } = dto

  requireInr(currency)

  return {
    ...budget,
    limit: paiseToRupees(limitPaise),
  }
}

function contributionFromDto(dto: ContributionDto): Contribution {
  const { amountPaise, currency, ...contribution } = dto

  requireInr(currency)

  return {
    ...contribution,
    amount: paiseToRupees(amountPaise),
  }
}

function goalFromDto(dto: SavingsGoalDto): SavingsGoal {
  const {
    targetAmountPaise,
    savedAmountPaise,
    currency,
    contributions,
    ...goal
  } = dto

  requireInr(currency)

  return {
    ...goal,
    targetAmount: paiseToRupees(targetAmountPaise),
    savedAmount: paiseToRupees(savedAmountPaise),
    contributions: contributions.map(contributionFromDto),
  }
}


export const financeService: FinanceService = {
  getSnapshot(): Promise<FinanceSnapshot> {
    if (USE_MOCK_API) return mockDelay(createMockSnapshot(), 700)

    return request<FinanceSnapshotDto>('finance/snapshot')
      .then((snapshot) => ({
        transactions: snapshot.transactions.map(transactionFromDto),
        budgets: snapshot.budgets.map(budgetFromDto),
        goals: snapshot.goals.map(goalFromDto),
      }))
  },

  createTransaction(input: TransactionInput): Promise<Transaction> {
    if (USE_MOCK_API) {
      return mockDelay({ ...input, id: createId('tx') })
    }

    return request<TransactionDto>('finance/transactions', {
      method: 'POST',
      body: JSON.stringify(transactionToDto(input)),
    }).then(transactionFromDto)
  },

  updateTransaction(id: string, input: TransactionInput): Promise<Transaction> {
    if (USE_MOCK_API) return mockDelay({ ...input, id })

    return request<TransactionDto>(
      `finance/transactions/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(transactionToDto(input)),
      },
    ).then(transactionFromDto)
  },

  deleteTransaction(id: string): Promise<void> {
    if (USE_MOCK_API) return mockDelay(undefined, 300)

    return requestNoContent(
      `finance/transactions/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    )
  },

  saveBudget(input: BudgetInput, id?: string): Promise<Budget> {
    if (USE_MOCK_API) {
      return mockDelay({ ...input, id: id ?? createId('bd') })
    }

    return request<BudgetDto>(
      id
        ? `finance/budgets/${encodeURIComponent(id)}`
        : 'finance/budgets',
      {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify({
          category: input.category,
          limitPaise: rupeesToPaise(input.limit),
          currency: 'INR',
        }),
      },
    ).then(budgetFromDto)
  },

  deleteBudget(_id: string): Promise<void> {
    if (USE_MOCK_API) return mockDelay(undefined, 300)

    return requestNoContent(
      `finance/budgets/${encodeURIComponent(_id)}`,
      { method: 'DELETE' },
    )
  },

  saveGoal(input: SavingsGoalInput, existing?: SavingsGoal): Promise<SavingsGoal> {
    if (USE_MOCK_API) {
      const goal: SavingsGoal = existing
        ? { ...existing, ...input }
        : {
            ...input,
            id: createId('goal'),
            createdAt: todayISO(),
            contributions: [],
          }

      return mockDelay(goal)
    }

    return request<SavingsGoalDto>(
      existing
        ? `finance/goals/${encodeURIComponent(existing.id)}`
        : 'finance/goals',
      {
        method: existing ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: input.name,
          targetAmountPaise: rupeesToPaise(input.targetAmount),
          savedAmountPaise: rupeesToPaise(input.savedAmount),
          targetDate: input.targetDate,
          currency: 'INR',
        }),
      },
    ).then(goalFromDto)
  },

  deleteGoal(_id: string): Promise<void> {
    if (USE_MOCK_API) return mockDelay(undefined, 300)

    return requestNoContent(
      `finance/goals/${encodeURIComponent(_id)}`,
      { method: 'DELETE' },
    )
  },

  addContribution(_goalId: string, amount: number, date: string): Promise<Contribution> {
    if (USE_MOCK_API) {
      return mockDelay({ id: createId('c'), amount, date })
    }

    return request<ContributionDto>(
      `finance/goals/${encodeURIComponent(_goalId)}/contributions`,
      {
        method: 'POST',
        body: JSON.stringify({
          amountPaise: rupeesToPaise(amount),
          date,
          currency: 'INR',
        }),
      },
    ).then(contributionFromDto)
  },
}