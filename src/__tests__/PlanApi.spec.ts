import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule, { ApiError } from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'
import { useAnalysisStore } from '@/stores/analysis'
import { analysisKey } from '@/utils/dayAnalysis'
import type { DayAnalysisInput } from '@/types/analysis.types'

const payload = {
  title: 'Прогулка',
  startDate: '2099-01-01',
  endDate: '2099-01-02',
  startTime: '23:30',
  endTime: '00:30',
  placeId: null,
  placeLabelSnapshot: null,
  description: '',
  photo: '',
}
const event = {
  ...payload,
  id: 'event',
  tripId: 'trip',
  startTime: '23:30:00',
  endTime: '00:30:00',
}
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())

it('creates and updates events using server records, preserving the end date', async () => {
  const post = vi.spyOn(apiModule, 'post').mockResolvedValue({ data: event })
  const store = useTravelStore()
  await store.saveEvent('trip', payload)
  expect(post).toHaveBeenCalledWith('trips/trip/events', payload, { notify: false })
  expect(store.events[0]).toMatchObject({
    day: payload.startDate,
    endDay: payload.endDate,
    start: '23:30',
    end: '00:30',
    place: '',
  })
  vi.spyOn(apiModule, 'patch').mockResolvedValue({ data: { ...event, title: 'Ночная прогулка' } })
  await store.saveEvent('trip', { ...payload, title: 'Ночная прогулка' }, 'event')
  expect(store.events).toHaveLength(1)
  expect(store.events[0]?.title).toBe('Ночная прогулка')
})

it('keeps events after failed deletion and removes them only after success', async () => {
  vi.spyOn(apiModule, 'post').mockResolvedValue({ data: event })
  const store = useTravelStore()
  await store.saveEvent('trip', payload)
  const remove = vi.spyOn(apiModule, 'delete').mockRejectedValue(new Error('Ошибка удаления'))
  await expect(store.deleteEvent('trip', 'event')).rejects.toThrow('Ошибка удаления')
  expect(store.events).toHaveLength(1)
  remove.mockResolvedValue(undefined)
  await store.deleteEvent('trip', 'event')
  expect(store.events).toEqual([])
})

it('uses the times returned by reorder and preserves events from other days', async () => {
  vi.spyOn(apiModule, 'post').mockResolvedValue({ data: event })
  const store = useTravelStore()
  await store.saveEvent('trip', payload)
  store.events.push({ ...store.events[0]!, id: 'other', day: '2099-01-03' })
  const put = vi
    .spyOn(apiModule, 'put')
    .mockResolvedValue({ data: [{ ...event, startTime: '09:00:00', endTime: '10:00:00' }] })
  await store.reorderEvents('trip', '2099-01-01', ['event', 'second'])
  expect(put).toHaveBeenCalledWith(
    'trips/trip/days/2099-01-01/event-order',
    { eventIds: ['event', 'second'] },
    { notify: false },
  )
  expect(store.events.find((item) => item.id === 'event')?.start).toBe('09:00')
  expect(store.events.find((item) => item.id === 'other')?.day).toBe('2099-01-03')
})

it('loads saved cost estimates, treats 404 as no estimate and displays calculation failures', async () => {
  const input: DayAnalysisInput = {
    tripId: 'trip',
    tripName: 'Рим',
    country: 'Италия',
    date: '2099-01-01',
    currency: 'RUB',
    events: [],
  }
  const store = useAnalysisStore()
  const key = analysisKey(input)
  const get = vi.spyOn(apiModule, 'get').mockRejectedValue(new ApiError('Нет расчёта', 404))
  await store.loadDay(input)
  expect(store.errors[key]).toBe('')
  get.mockResolvedValue({
    data: {
      calculatedAt: '2099-01-01T10:00:00Z',
      isCurrent: true,
      costs: [{ eventId: 'event', amount: '120.50' }],
    },
  })
  await store.loadDay(input)
  expect(store.results[key]?.result.costs[0]?.amount).toBe(120.5)
  vi.spyOn(apiModule, 'post').mockRejectedValue(new Error('Сервис недоступен'))
  await store.loadDay(input, true)
  expect(store.errors[key]).toBe('Сервис недоступен')
  expect(store.pending[key]).toBe(false)
})
