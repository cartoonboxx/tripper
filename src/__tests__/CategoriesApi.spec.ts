import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())

it('adds the server category to records and selection options without duplicates', async () => {
  const category = { id: 'coffee', domain: 'expenses' as const, name: 'Кофе' }
  const post = vi.spyOn(apiModule, 'post').mockResolvedValue({ data: category })
  const store = useTravelStore()
  await store.addCategory('expenses', ' Кофе ')
  expect(post).toHaveBeenCalledWith(
    'categories',
    { domain: 'expenses', name: 'Кофе' },
    { notify: false },
  )
  expect(store.categoryRecords).toEqual([category])
  expect(store.categoryOptions('expenses')).toContainEqual({ label: 'Кофе', value: 'Кофе' })
  expect(store.categories.places).not.toContain('Кофе')
  await store.addCategory('expenses', 'Кофе')
  expect(store.categoryRecords).toHaveLength(1)
  expect(store.categories.expenses.filter((name) => name === 'Кофе')).toHaveLength(1)
})

it('keeps state intact when creating a category fails', async () => {
  vi.spyOn(apiModule, 'post').mockRejectedValue(new Error('Категория уже существует'))
  const store = useTravelStore()
  const before = JSON.stringify(store.$state)
  await expect(store.addCategory('places', 'Кофе')).rejects.toThrow('Категория уже существует')
  expect(JSON.stringify(store.$state)).toBe(before)
})
