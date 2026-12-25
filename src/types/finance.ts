export type TransactionType = 'income' | 'expense'

export type CategoryId =
  | 'salary'
  | 'freelance'
  | 'gifts'
  | 'housing'
  | 'groceries'
  | 'dining'
  | 'transport'
  | 'utilities'
  | 'health'
  | 'entertainment'
  | 'shopping'
  | 'education'
  | 'other'

export interface Category {
  id: CategoryId
  label: string
  type: TransactionType
}

/** UI/domain amounts are rupees with at most two decimal places; API DTOs use integer paise. */
export interface Transaction {
  id: string
  description: string
  amount: number
  type: TransactionType
  category: CategoryId
  /** ISO date, YYYY-MM-DD */
  date: string
  note?: string
}

export type TransactionInput = Omit<Transaction, 'id'>

export interface Budget {
  id: string
  category: CategoryId
  limit: number
}

export type BudgetInput = Omit<Budget, 'id'>

export interface Contribution {
  id: string
  amount: number
  date: string
}

export interface SavingsGoal {
  id: string
  name: string
  targetAmount: number
  savedAmount: number
  targetDate: string
  createdAt: string
  contributions: Contribution[]
}

export interface SavingsGoalInput {
  name: string
  targetAmount: number
  savedAmount: number
  targetDate: string
}

export interface FinanceSnapshot {
  transactions: Transaction[]
  budgets: Budget[]
  goals: SavingsGoal[]
}

export interface MonthSummary {
  month: string
  label: string
  income: number
  expenses: number
  net: number
  /** Share of income not spent, 0–1. Null when there is no income. */
  savingsRate: number | null
}

export interface CategoryTotal {
  category: CategoryId
  amount: number
  share: number
}

export type ObservationTone = 'neutral' | 'positive' | 'attention'

export interface Observation {
  id: string
  title: string
  detail: string
  method: string
  tone: ObservationTone
}
