import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'

const payload = {
  name: 'Рим',
  country: 'Италия',
  startDate: '2099-01-01',
  endDate: '2099-01-03',
  notes: 'Заметки',
  photo: 'cover.jpg',
}
const row = { ...payload, id: 'trip', role: 'organizer' as const }
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())

it('creates a trip using the API response and updates it without duplicates', async () => {
  const post = vi.spyOn(apiModule, 'post').mockResolvedValue({ data: row })
  const store = useTravelStore()
  const trip = await store.saveTrip(payload)
  expect(post).toHaveBeenCalledWith('trips', payload, { notify: false })
  expect(trip).toMatchObject({
    id: 'trip',
    start: payload.startDate,
    end: payload.endDate,
    image: 'cover.jpg',
    role: 'organizer',
  })
  const patch = vi
    .spyOn(apiModule, 'patch')
    .mockResolvedValue({ data: { ...row, name: 'Новый Рим' } })
  await store.saveTrip({ ...payload, name: 'Новый Рим' }, trip.id)
  expect(patch).toHaveBeenCalledWith(
    'trips/trip',
    { ...payload, name: 'Новый Рим' },
    { notify: false },
  )
  expect(store.trips).toHaveLength(1)
  expect(store.trips[0]?.name).toBe('Новый Рим')
})

it('preserves the store when saving fails', async () => {
  vi.spyOn(apiModule, 'post').mockRejectedValue(new Error('Ошибка сервера'))
  const store = useTravelStore()
  await expect(store.saveTrip(payload)).rejects.toThrow('Ошибка сервера')
  expect(store.trips).toEqual([])
})

it('discards a response received after the account changes', async () => {
  let finish!: (value: unknown) => void
  vi.spyOn(apiModule, 'post').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  const store = useTravelStore()
  store.userId = 'first'
  const pending = store.saveTrip(payload)
  store.clearData()
  finish({ data: row })
  await expect(pending).rejects.toThrow('Аккаунт изменился')
  expect(store.trips).toEqual([])
})
