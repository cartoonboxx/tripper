import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'

const payload = {
  name: 'Музей',
  categoryId: 'museum',
  address: 'Улица',
  latitude: '0',
  longitude: '37.6',
  description: 'Заметка',
}
const row = { ...payload, id: 'place', photo: null }
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())

it('creates and updates places using server IDs and coordinates', async () => {
  const post = vi.spyOn(apiModule, 'post').mockResolvedValue(row)
  const patch = vi.spyOn(apiModule, 'patch').mockResolvedValue({ ...row, name: 'Новый музей' })
  const store = useTravelStore()
  store.categoryRecords = [{ id: 'museum', domain: 'places', name: 'Музей' }]
  await store.savePlace(payload)
  expect(post).toHaveBeenCalledWith('places', payload, { notify: false })
  expect(store.places[0]).toMatchObject({
    id: 'place',
    category: 'Музей',
    coordinates: { latitude: 0, longitude: 37.6 },
  })
  await store.savePlace({ ...payload, name: 'Новый музей' }, 'place')
  expect(patch).toHaveBeenCalledWith(
    'places/place',
    { ...payload, name: 'Новый музей' },
    { notify: false },
  )
  expect(store.places).toHaveLength(1)
  expect(store.places[0]?.name).toBe('Новый музей')
})

it('preserves places when deletion fails and removes them after success', async () => {
  vi.spyOn(apiModule, 'post').mockResolvedValue(row)
  const remove = vi
    .spyOn(apiModule, 'delete')
    .mockRejectedValueOnce(new Error('Ошибка'))
    .mockResolvedValue(undefined)
  const store = useTravelStore()
  await store.savePlace(payload)
  await expect(store.deletePlace('place')).rejects.toThrow('Ошибка')
  expect(store.places).toHaveLength(1)
  await store.deletePlace('place')
  expect(remove).toHaveBeenCalledWith('places/place', { notify: false })
  expect(store.places).toEqual([])
})

it('ignores a saved place after the account changes', async () => {
  vi.spyOn(apiModule, 'post').mockImplementation(async () => {
    useTravelStore().clearData()
    return row
  })
  const store = useTravelStore()
  store.userId = 'user'
  await expect(store.savePlace(payload)).rejects.toThrow('Аккаунт изменился')
  expect(store.places).toEqual([])
})
