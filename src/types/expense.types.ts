import type { Category } from './category.types'

export interface ExpenseForm {
  title: string
  category: Category | null
  amount: string
  tripId: string
}

export interface ExpenseSummary {
  total: string
  count: number
  currency: 'RUB'
  byCategory: { categoryId: string | null; name: string; total: string }[]
}
