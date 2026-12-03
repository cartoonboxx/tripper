import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { requestDayAnalysis } from '@/services/dayAnalysis'
import { useAnalysisStore } from '@/stores/analysis'
import { createAnalysisInput } from '@/utils/analysisInput'
import {
  analysisFingerprint,
  analysisKey,
  dayTotal,
  emptyDayAnalysis,
  validAnalysisInput,
  validDayAnalysis,
} from '@/utils/dayAnalysis'
import type { DayAnalysis, DayAnalysisInput } from '@/types/analysis.types'
import type { PlanEvent, Trip } from '@/types/trip.types'

vi.mock('@/services/dayAnalysis', () => ({
  requestDayAnalysis: vi.fn<typeof requestDayAnalysis>(),
}))
const request = vi.mocked(requestDayAnalysis)
const trip: Trip = {
  id: 'trip',
  name: 'Рим',
  country: 'Италия',
  start: '2027-05-01',
  end: '2027-05-03',
  image: '',
  status: 'upcoming',
  archived: false,
  notes: '',
  role: 'organizer',
}
const event: PlanEvent = {
  id: 'e1',
  tripId: trip.id,
  day: trip.start,
  title: 'Музей',
  start: '10:00',
  end: '11:00',
  place: 'Музей',
  description: '',
  image: '',
}
function input(day = trip.start, events = [event]) {
  return createAnalysisInput(trip, day, events, [])
}
function result(value: DayAnalysisInput): DayAnalysis {
  return {
    summary: 'День с музеем и прогулкой.',
    pace: 'balanced',
    recommendations: ['Оставьте время на дорогу.'],
    costs: value.events.map((event) => ({
      eventId: event.id,
      amount: 1250.25,
      note: 'Примерная цена входа.',
    })),
    assumptions: ['Оценка на одного взрослого.'],
  }
}

beforeEach(() => {
  Object.assign(event, { day: trip.start, description: '', title: 'Музей' })
  localStorage.clear()
  setActivePinia(createPinia())
  request.mockReset()
  request.mockImplementation(async (value) => result(value))
})
afterEach(() => vi.restoreAllMocks())

describe('day analysis cache', () => {
  it('shares analysis and budget results and persists them across reloads', async () => {
    const store = useAnalysisStore()
    const value = input()
    await store.analyzeDays([value])
    await store.analyzeDays([value])
    expect(request).toHaveBeenCalledTimes(1)
    expect(dayTotal(store.results[analysisKey(value)]!.result)).toBe(1250.25)
    setActivePinia(createPinia())
    await useAnalysisStore().analyzeDays([value])
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('recomputes only days changed by additions, edits, deletion or moving an event', async () => {
    const events = [event, { ...event, id: 'e2', day: '2027-05-02' }]
    const store = useAnalysisStore()
    const days = [trip.start, '2027-05-02']
    const analyze = () => store.analyzeDays(days.map((day) => input(day, events)))
    await analyze()
    request.mockClear()
    events.push({ ...event, id: 'e3' })
    await analyze()
    expect(request.mock.calls.map(([value]) => value.date)).toEqual([trip.start])
    request.mockClear()
    events[0]!.description = 'Билет 1500 рублей'
    await analyze()
    expect(request.mock.calls.map(([value]) => value.date)).toEqual([trip.start])
    request.mockClear()
    events.pop()
    await analyze()
    expect(request.mock.calls.map(([value]) => value.date)).toEqual([trip.start])
    request.mockClear()
    events[0]!.day = '2027-05-02'
    await analyze()
    expect(request.mock.calls.map(([value]) => value.date)).toEqual(['2027-05-02'])
    expect(store.results[analysisKey(input(trip.start, events))]!.result.costs).toEqual([])
  })

  it('keeps successful days and retries only failed days', async () => {
    const first = input()
    const second = input('2027-05-02', [{ ...event, id: 'e2', day: '2027-05-02' }])
    request.mockRejectedValueOnce(new Error('Лимит Cloudflare'))
    const store = useAnalysisStore()
    await store.analyzeDays([first, second])
    expect(store.errors[analysisKey(first)]).toBe('Лимит Cloudflare')
    expect(store.results[analysisKey(second)]).toBeDefined()
    request.mockClear()
    await store.analyzeDays([first, second])
    expect(request).toHaveBeenCalledExactlyOnceWith(first)
    expect(store.errors[analysisKey(first)]).toBeUndefined()
  })

  it('deduplicates concurrent requests even when the provider fails', async () => {
    let reject!: (error: Error) => void
    request.mockImplementation(
      () =>
        new Promise((_, no) => {
          reject = no
        }),
    )
    const store = useAnalysisStore()
    const first = store.analyzeDay(input())
    const second = store.analyzeDay(input())
    reject(new Error('Ошибка'))
    await Promise.all([first, second])
    expect(request).toHaveBeenCalledTimes(1)
    expect(store.pending[analysisKey(input())]).toBeUndefined()
  })

  it('labels results from an older in-flight plan as stale and can update them', async () => {
    let finish!: (value: DayAnalysis) => void
    request.mockImplementationOnce(
      () =>
        new Promise((yes) => {
          finish = yes
        }),
    )
    const store = useAnalysisStore()
    const old = input()
    const next = input(trip.start, [{ ...event, title: 'Новый музей' }])
    const pending = store.analyzeDay(old)
    finish(result(old))
    await pending
    expect(store.results[analysisKey(next)]!.fingerprint).not.toBe(analysisFingerprint(next))
    await store.analyzeDay(next)
    expect(store.results[analysisKey(next)]!.fingerprint).toBe(analysisFingerprint(next))
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('isolates trips and handles empty days without an AI request', async () => {
    const store = useAnalysisStore()
    await store.analyzeDay(input('2027-05-03'))
    expect(request).not.toHaveBeenCalled()
    expect(dayTotal(store.results[analysisKey(input('2027-05-03'))]!.result)).toBe(0)
    await store.analyzeDay(input())
    await store.analyzeDay({ ...input(), tripId: 'other' })
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('retains the report in memory when local storage is full', async () => {
    const store = useAnalysisStore()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    await store.analyzeDay(input())
    expect(store.storageError).toBe(true)
    expect(store.results[analysisKey(input())]!.result.summary).toBeTruthy()
  })

  it('ignores malformed saved reports', () => {
    localStorage.setItem(
      'tripper:day-analysis:v1',
      JSON.stringify({ broken: { result: { summary: 'bad' } } }),
    )
    expect(useAnalysisStore().results).toEqual({})
  })
})

describe('analysis input and result validation', () => {
  it('invalidates linked place details and ignores photos and unrelated events', () => {
    const initial = analysisFingerprint(input())
    expect(
      analysisFingerprint(
        input(trip.start, [
          { ...event, image: 'data:image/png;base64,abc' },
          { ...event, id: 'other', tripId: 'other' },
        ]),
      ),
    ).toBe(initial)
    const place = {
      id: 'p1',
      name: event.place,
      category: 'Музей',
      address: 'Рим',
      image: '',
      description: '',
    }
    const first = createAnalysisInput(trip, trip.start, [event], [place])
    const next = createAnalysisInput(
      trip,
      trip.start,
      [event],
      [{ ...place, address: 'Флоренция' }],
    )
    expect(analysisFingerprint(first)).not.toBe(analysisFingerprint(next))
  })

  it('rejects invalid dates, oversized inputs and invalid monetary values', () => {
    expect(validAnalysisInput(input())).toBe(true)
    expect(validAnalysisInput({ ...input(), date: '2027-02-30' })).toBe(false)
    expect(
      validAnalysisInput(input(trip.start, [{ ...event, description: 'x'.repeat(2001) }])),
    ).toBe(false)
    const report = result(input())
    expect(validDayAnalysis(report)).toBe(true)
    for (const amount of [-1, NaN, Infinity, '1500']) {
      expect(
        validDayAnalysis({ ...report, costs: [{ eventId: event.id, amount, note: '' }] }),
      ).toBe(false)
    }
    expect(dayTotal(emptyDayAnalysis())).toBe(0)
  })
})
