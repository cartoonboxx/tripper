import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { shallowMount } from '@vue/test-utils'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'
import { useAnalysisStore } from '@/stores/analysis'
import { useUtilsStore } from '@/stores/utils'
import TripAnalysis from '@/components/trip/TripAnalysis/TripAnalysis.vue'
import { createAnalysisInput } from '@/utils/analysisInput'
import { analysisKey, analysisFingerprint, emptyDayAnalysis } from '@/utils/dayAnalysis'
import type { Trip, PlanEvent } from '@/types/trip.types'

const trip: Trip = {
  id: 'trip',
  name: 'Рим',
  country: 'Италия',
  start: '2099-01-01',
  end: '2099-01-01',
  image: '',
  notes: '',
  role: 'organizer',
  status: 'upcoming',
  archived: false,
}
const event: PlanEvent = {
  id: 'event',
  tripId: trip.id,
  title: 'Музей',
  day: trip.start,
  start: '10:00',
  end: '11:00',
  image: '',
  description: '',
  place: '',
}
const expense = {
  id: 'expense',
  tripId: trip.id,
  title: event.title,
  amount: '850.50',
  categoryId: null,
}

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())

function fixture() {
  const travel = useTravelStore()
  travel.trips = [trip]
  travel.events = [event]
  const input = createAnalysisInput(trip, trip.start, travel.events, [])
  useAnalysisStore().results[analysisKey(input)] = {
    fingerprint: analysisFingerprint(input),
    analyzedAt: '2099-01-01T10:00:00Z',
    result: { ...emptyDayAnalysis(), costs: [{ eventId: event.id, amount: 850.5, note: '' }] },
  }
  const wrapper = shallowMount(TripAnalysis, {
    props: { trip, days: [trip.start], selectedDay: trip.start },
    global: { mocks: { $utilsStore: useUtilsStore() } },
  })
  return { wrapper, travel }
}

it('imports server records and upserts repeated responses without duplicating local expenses', async () => {
  const { travel } = fixture()
  const post = vi
    .spyOn(apiModule, 'post')
    .mockResolvedValue({ data: [expense], meta: { created: 1, skipped: 0 } })
  await travel.saveAnalysisExpenses(trip.id)
  await travel.saveAnalysisExpenses(trip.id)
  expect(post).toHaveBeenCalledWith('trips/trip/expenses/from-analysis', undefined, {
    notify: false,
  })
  expect(travel.expenses).toHaveLength(1)
  expect(travel.expenses[0]).toMatchObject({
    id: 'expense',
    amount: 850.5,
    category: 'Без категории',
  })
})

it('preserves local expenses on failed imports and ignores responses after an account switch', async () => {
  const { travel } = fixture()
  const post = vi.spyOn(apiModule, 'post').mockRejectedValue(new Error('Ошибка сохранения'))
  await expect(travel.saveAnalysisExpenses(trip.id)).rejects.toThrow('Ошибка сохранения')
  expect(travel.expenses).toHaveLength(0)
  post.mockImplementation(async () => {
    travel.clearData()
    return { data: [expense], meta: { created: 1, skipped: 0 } }
  })
  travel.userId = 'user'
  await expect(travel.saveAnalysisExpenses(trip.id)).rejects.toThrow('Аккаунт изменился')
  expect(travel.expenses).toHaveLength(0)
})

it('blocks duplicate clicks and exposes errors while allowing a retry', async () => {
  const { wrapper, travel } = fixture()
  const notify = vi.spyOn(useUtilsStore(), 'notify')
  let reject!: (error: Error) => void
  const save = vi.spyOn(travel, 'saveAnalysisExpenses').mockImplementation(
    () =>
      new Promise((_resolve, rejectRequest) => {
        reject = rejectRequest
      }),
  )
  expect(wrapper.vm.canSaveExpenses).toBe(true)
  const request = wrapper.vm.saveExpenses()
  await wrapper.vm.saveExpenses()
  expect(save).toHaveBeenCalledTimes(1)
  reject(new Error('Обновите расчёт'))
  await request
  expect(wrapper.vm.saveError).toBe('Обновите расчёт')
  expect(wrapper.vm.savingExpenses).toBe(false)
  expect(notify).not.toHaveBeenCalled()
  save.mockResolvedValue({ created: 0, skipped: 1 })
  await wrapper.vm.saveExpenses()
  expect(wrapper.vm.saveError).toBe('')
  expect(notify).toHaveBeenCalledWith('Все расходы из анализа уже сохранены', 'success')
  wrapper.unmount()
})

it('blocks day-only reports, stale estimates, free plans and viewers', async () => {
  const { wrapper, travel } = fixture()
  wrapper.vm.reportDate = trip.start
  expect(wrapper.vm.canSaveExpenses).toBe(false)
  wrapper.vm.reportDate = ''
  travel.events[0] = { ...event, description: 'Changed' }
  expect(wrapper.vm.canSaveExpenses).toBe(false)
  travel.events = [event]
  const result = Object.values(useAnalysisStore().results)[0]!
  result.result.costs[0]!.amount = 0
  expect(wrapper.vm.canSaveExpenses).toBe(false)
  result.result.costs[0]!.amount = 850.5
  await wrapper.setProps({ trip: { ...trip, role: 'viewer' } })
  expect(wrapper.vm.canSaveExpenses).toBe(false)
  const post = vi.spyOn(apiModule, 'post')
  travel.trips = [{ ...trip, role: 'viewer' }]
  await expect(travel.saveAnalysisExpenses(trip.id)).rejects.toThrow('организатор')
  expect(post).not.toHaveBeenCalled()
  wrapper.unmount()
})
