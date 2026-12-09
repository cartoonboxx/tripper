import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { requestDayAnalysis } from '@/services/dayAnalysis'
import { createAnalysisInput } from '@/utils/analysisInput'
import {
  analysisFingerprint,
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
