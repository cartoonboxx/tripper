import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())

it('deletes own categories only after server success and preserves saved place labels', async () => {
  const store = useTravelStore()
  store.userId = 'user'
  store.categoryRecords = [{ id: 'custom', ownerId: 'user', domain: 'places', name: 'Своя' }]
  store.categories.places = ['Своя']
  store.places = [
    { id: 'place', name: 'Место', category: 'Своя', address: '', description: '', image: '' },
  ]
  const remove = vi
    .spyOn(apiModule, 'delete')
    .mockRejectedValueOnce(new Error('Ошибка'))
    .mockResolvedValue(undefined)
  await expect(store.deleteCategory('custom')).rejects.toThrow('Ошибка')
  expect(store.categoryRecords).toHaveLength(1)
  await store.deleteCategory('custom')
  expect(remove).toHaveBeenLastCalledWith('categories/custom', { notify: false })
  expect(store.categoryRecords).toEqual([])
  expect(store.categories.places).toEqual([])
  expect(store.places[0]?.category).toBe('Своя')
})

it('removes defaults through the API and refuses foreign categories', async () => {
  const store = useTravelStore()
  store.userId = 'user'
  store.categoryRecords = [
    { id: 'default', ownerId: null, domain: 'places', name: 'Общая' },
    { id: 'foreign', ownerId: 'other', domain: 'places', name: 'Чужая' },
  ]
  const remove = vi.spyOn(apiModule, 'delete').mockResolvedValue(undefined)
  await store.deleteCategory('default')
  expect(remove).toHaveBeenCalledWith('categories/default', { notify: false })
  expect(store.categoryRecords.map((row) => row.id)).toEqual(['foreign'])
  await expect(store.deleteCategory('foreign')).rejects.toThrow('только свои')
  expect(remove).toHaveBeenCalledTimes(1)
})
