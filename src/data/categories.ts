import type { Category, CategoryId, TransactionType } from '@/types/finance'

export const CATEGORIES: Category[] = [
  { id: 'salary', label: 'Salary', type: 'income' },
  { id: 'freelance', label: 'Freelance', type: 'income' },
  { id: 'gifts', label: 'Gifts & other income', type: 'income' },
  { id: 'housing', label: 'Housing', type: 'expense' },
  { id: 'groceries', label: 'Groceries', type: 'expense' },
  { id: 'dining', label: 'Dining out', type: 'expense' },
  { id: 'transport', label: 'Transport', type: 'expense' },
  { id: 'utilities', label: 'Utilities', type: 'expense' },
  { id: 'health', label: 'Health & fitness', type: 'expense' },
  { id: 'entertainment', label: 'Entertainment', type: 'expense' },
  { id: 'shopping', label: 'Shopping', type: 'expense' },
  { id: 'education', label: 'Education', type: 'expense' },
  { id: 'other', label: 'Other', type: 'expense' },
]

const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.id, c]))

export function getCategory(id: CategoryId): Category {
  return CATEGORY_MAP.get(id) ?? { id: 'other', label: 'Other', type: 'expense' }
}

export function categoriesFor(type: TransactionType): Category[] {
  return CATEGORIES.filter((c) => c.type === type)
}

export const EXPENSE_CATEGORIES = categoriesFor('expense')
