import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())
const category = { id: 'food', name: 'Питание', domain: 'expenses' as const }
const form = { title: 'Обед', amount: '123.45', category, tripId: 'trip' }

it('updates an expense from the server response without creating duplicates', async () => {
  const store = useTravelStore()
  store.expenses = [
    {
      id: 'expense',
      tripId: 'trip',
      title: 'Старый обед',
      category: 'Питание',
      categoryId: 'food',
      amount: 10,
    },
  ]
  const patch = vi
    .spyOn(apiModule, 'patch')
    .mockResolvedValue({
      data: { id: 'expense', tripId: 'trip', title: 'Обед', categoryId: 'food', amount: '123.45' },
    })
  await store.updateExpense(form, 'trip', 'expense')
  expect(patch).toHaveBeenCalledWith(
    'trips/trip/expenses/expense',
    { title: 'Обед', amount: '123.45', categoryId: 'food' },
    { notify: false },
  )
  expect(store.expenses).toHaveLength(1)
  expect(store.expenses[0]).toMatchObject({ title: 'Обед', amount: 123.45, categoryId: 'food' })
})

it('preserves expenses on failed deletion and deletes only the matching trip record', async () => {
  const store = useTravelStore()
  const expense = { id: 'expense', tripId: 'trip', title: 'Обед', category: 'Питание', amount: 10 }
  store.expenses = [expense, { ...expense, tripId: 'other' }]
  const remove = vi.spyOn(apiModule, 'delete').mockRejectedValue(new Error('Ошибка'))
  await expect(store.deleteExpense('trip', 'expense')).rejects.toThrow('Ошибка')
  expect(store.expenses).toHaveLength(2)
  remove.mockResolvedValue(undefined)
  await store.deleteExpense('trip', 'expense')
  expect(store.expenses.map((expense) => expense.tripId)).toEqual(['other'])
})

it('loads the summary from the dedicated endpoint', async () => {
  const summary = { total: '999.25', count: 10, currency: 'RUB', byCategory: [] }
  const get = vi.spyOn(apiModule, 'get').mockResolvedValue({ data: summary })
  expect(await useTravelStore().getExpenseSummary('trip')).toEqual(summary)
  expect(get).toHaveBeenCalledWith('trips/trip/expenses/summary', { notify: false })
})
