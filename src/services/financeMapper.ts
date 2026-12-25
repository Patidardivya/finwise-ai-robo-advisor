import type {
  BudgetDto,
  BudgetWriteDto,
  ContributionDto,
  ContributionWriteDto,
  FinanceSnapshotDto,
  SavingsGoalDto,
  SavingsGoalWriteDto,
  TransactionDto,
  TransactionWriteDto,
} from '@/types/api'
import type { Budget, BudgetInput, Contribution, FinanceSnapshot, SavingsGoal, SavingsGoalInput, Transaction, TransactionInput } from '@/types/finance'
import type { CurrencyCode } from '@/types/app'
import { paiseToRupees, rupeesToPaise } from '@/utils/money'

function assertRupeeCurrency(currency: CurrencyCode): asserts currency is 'INR' {
  if (currency !== 'INR') {
    throw new RangeError('Finance records are stored as rupees in this prototype; currency conversion is not implemented.')
  }
}

export function transactionFromDto(dto: TransactionDto): Transaction {
  const { amountPaise, currency, ...fields } = dto
  assertRupeeCurrency(currency)
  return { ...fields, amount: paiseToRupees(amountPaise) }
}

export function transactionToDto(input: TransactionInput, currency: 'INR'): TransactionWriteDto {
  const { amount, ...fields } = input
  return { ...fields, amountPaise: rupeesToPaise(amount), currency }
}

export function budgetFromDto(dto: BudgetDto): Budget {
  const { limitPaise, currency, ...fields } = dto
  assertRupeeCurrency(currency)
  return { ...fields, limit: paiseToRupees(limitPaise) }
}

export function budgetToDto(input: BudgetInput, currency: 'INR'): BudgetWriteDto {
  const { limit, ...fields } = input
  return { ...fields, limitPaise: rupeesToPaise(limit), currency }
}

export function contributionFromDto(dto: ContributionDto): Contribution {
  const { amountPaise, currency, ...fields } = dto
  assertRupeeCurrency(currency)
  return { ...fields, amount: paiseToRupees(amountPaise) }
}

export function contributionToDto(input: Omit<Contribution, 'id'>, currency: 'INR'): ContributionWriteDto {
  const { amount, ...fields } = input
  return { ...fields, amountPaise: rupeesToPaise(amount), currency }
}

export function savingsGoalFromDto(dto: SavingsGoalDto): SavingsGoal {
  const { targetAmountPaise, savedAmountPaise, currency, contributions, ...fields } = dto
  assertRupeeCurrency(currency)
  return {
    ...fields,
    targetAmount: paiseToRupees(targetAmountPaise),
    savedAmount: paiseToRupees(savedAmountPaise),
    contributions: contributions.map(contributionFromDto),
  }
}

export function savingsGoalToDto(input: SavingsGoalInput, currency: 'INR'): SavingsGoalWriteDto {
  const { targetAmount, savedAmount, ...fields } = input
  return {
    ...fields,
    targetAmountPaise: rupeesToPaise(targetAmount),
    savedAmountPaise: rupeesToPaise(savedAmount),
    currency,
  }
}

export function financeSnapshotFromDto(dto: FinanceSnapshotDto): FinanceSnapshot {
  return {
    transactions: dto.transactions.map(transactionFromDto),
    budgets: dto.budgets.map(budgetFromDto),
    goals: dto.goals.map(savingsGoalFromDto),
  }
}
