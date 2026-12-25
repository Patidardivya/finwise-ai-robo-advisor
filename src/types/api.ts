import type { CurrencyCode, NotificationPreferences, ThemePreference } from './app'
import type { ChatMessage } from './app'
import type { LearningProgress } from './education'
import type { Budget, BudgetInput, Contribution, SavingsGoal, SavingsGoalInput, Transaction, TransactionInput, TransactionType } from './finance'

/** API monetary values are integer paise; the React UI currently uses rupee numbers. */
export interface MoneyDto {
  amountPaise: number
  currency: CurrencyCode
}

export type TransactionDto = Omit<Transaction, 'amount'> & MoneyDto
export type TransactionWriteDto = Omit<TransactionInput, 'amount'> & MoneyDto

export type BudgetDto = Omit<Budget, 'limit'> & {
  limitPaise: number
  currency: CurrencyCode
}
export type BudgetWriteDto = Omit<BudgetInput, 'limit'> & {
  limitPaise: number
  currency: CurrencyCode
}

export type ContributionDto = Omit<Contribution, 'amount'> & MoneyDto
export type ContributionWriteDto = Omit<Contribution, 'id' | 'amount'> & MoneyDto

export type SavingsGoalDto = Omit<SavingsGoal, 'targetAmount' | 'savedAmount' | 'contributions'> & {
  targetAmountPaise: number
  savedAmountPaise: number
  currency: CurrencyCode
  contributions: ContributionDto[]
}
export type SavingsGoalWriteDto = Omit<SavingsGoalInput, 'targetAmount' | 'savedAmount'> & {
  targetAmountPaise: number
  savedAmountPaise: number
  currency: CurrencyCode
}

export interface FinanceSnapshotDto {
  transactions: TransactionDto[]
  budgets: BudgetDto[]
  goals: SavingsGoalDto[]
}

export interface TransactionListQuery {
  type?: TransactionType
  category?: Transaction['category']
  fromDate?: string
  toDate?: string
  search?: string
  page?: number
  pageSize?: number
}

export interface PaginatedResponse<T> {
  items: T[]
  page: number
  pageSize: number
  totalItems: number
}

export interface ApiErrorBody {
  code: string
  message: string
  requestId?: string
}

export interface UserSettingsDto {
  currency: CurrencyCode
  theme: ThemePreference
  notifications: NotificationPreferences
}

export interface EducationProgressDto {
  progress: LearningProgress
}

export interface EducationProgressService {
  getProgress(): Promise<EducationProgressDto>
  saveProgress(progress: LearningProgress): Promise<void>
}

export interface UserSettingsService {
  getSettings(): Promise<UserSettingsDto>
  updateSettings(settings: Partial<UserSettingsDto>): Promise<UserSettingsDto>
}

export interface MentorRequestDto {
  messages: Pick<ChatMessage, 'role' | 'content'>[]
}

export interface MentorResponseDto {
  message: ChatMessage
}
