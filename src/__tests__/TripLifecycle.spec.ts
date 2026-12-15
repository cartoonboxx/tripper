import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { mapTrip } from '@/api/travel'
import { useTravelStore } from '@/stores/travel'
const row = {
  id: 'trip',
  name: 'Рим',
  country: 'Италия',
  startDate: '2020-01-01',
  endDate: '2020-01-03',
  notes: '',
  photo: '',
  role: 'organizer' as const,
  archived: false,
}
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())
it('restores a past trip without changing its dates', async () => {
  const store = useTravelStore()
  store.trips = [mapTrip({ ...row, archived: true })]
  const patch = vi.spyOn(apiModule, 'patch').mockResolvedValue({ data: row })
  await store.setTripArchived('trip', false)
  expect(patch).toHaveBeenCalledWith('trips/trip', { archived: false }, { notify: false })
  expect(store.trips[0]).toMatchObject({ archived: false, start: '2020-01-01', end: '2020-01-03' })
})
it('keeps state after failed writes and removes related records after deletion succeeds', async () => {
  const store = useTravelStore()
  store.trips = [mapTrip(row)]
  store.checklists = [
    { id: 'attached', tripId: 'trip', title: 'Список', items: [] },
    { id: 'personal', tripId: '', title: 'Личный', items: [] },
  ]
  store.places = [
    { id: 'place', name: 'Музей', category: '', address: '', description: '', image: '' },
  ]
  vi.spyOn(apiModule, 'patch').mockRejectedValue(new Error('Ошибка'))
  await expect(store.setTripArchived('trip', true)).rejects.toThrow('Ошибка')
  expect(store.trips[0]?.archived).toBe(false)
  vi.spyOn(apiModule, 'delete')
    .mockRejectedValueOnce(new Error('Ошибка'))
    .mockResolvedValue(undefined)
  await expect(store.deleteTrip('trip')).rejects.toThrow('Ошибка')
  expect(store.trips).toHaveLength(1)
  await store.deleteTrip('trip')
  expect(store.trips).toEqual([])
  expect(store.checklists.map((list) => list.id)).toEqual(['personal'])
  expect(store.places).toHaveLength(1)
})
