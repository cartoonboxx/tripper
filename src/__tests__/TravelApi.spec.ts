import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'

vi.mock('@/api/apiModule', () => ({ default: { get: vi.fn<typeof apiModule.get>() } }))
const profile = { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#abcdef' }
const trip = {
  id: 'trip',
  name: 'Рим',
  country: 'Италия',
  startDate: '2020-01-01',
  endDate: '2020-01-03',
  photo: 'trip.jpg',
  archived: true,
  notes: '',
  role: 'organizer',
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
})

function mockCollections(hidden = false) {
  vi.mocked(apiModule.get).mockImplementation(async (path, options) => {
    const cursor = options?.params?.cursor
    const data: Record<string, unknown[]> = {
      trips: [trip],
      categories: [
        { id: 'food', name: 'Еда', domain: 'expenses', isActive: !hidden },
        { id: 'museum', name: 'Музеи', domain: 'places', isActive: !hidden },
      ],
      places: [
        {
          id: 'place',
          name: 'Музей',
          categoryId: 'museum',
          address: 'Рим',
          latitude: '41.900000',
          longitude: '12.500000',
          photo: 'place.jpg',
          description: '',
        },
      ],
      'trips/trip/events': [
        {
          id: 'event',
          tripId: 'trip',
          title: 'Посещение',
          startDate: '2020-01-01',
          startTime: '10:00:00',
          endTime: '11:00:00',
          placeId: 'place',
          placeLabelSnapshot: 'Музей',
          description: '',
          photo: '',
        },
      ],
      'trips/trip/members': [
        {
          tripId: 'trip',
          userId: 'user',
          name: 'Анна',
          email: profile.email,
          role: 'organizer',
          avatarColor: '#ffffff',
        },
      ],
      'trips/trip/expenses': [
        { id: 'expense', tripId: 'trip', title: 'Обед', categoryId: 'food', amount: '12.50' },
      ],
      checklists: [
        {
          id: options?.params?.tripId ? 'attached' : 'personal',
          tripId: options?.params?.tripId ?? null,
          title: 'Вещи',
          items: [],
        },
      ],
    }
    if (path === 'trips' && !cursor) return { data: [], meta: { nextCursor: 'page-two' } }
    return { data: data[path] ?? [], meta: { nextCursor: null } }
  })
}

describe('travel API loading', () => {
  it('keeps hidden category labels on saved records but removes them from new choices', async () => {
    mockCollections(true)
    const store = useTravelStore()
    await store.loadData(profile)
    expect(store.categoryRecords).toEqual([])
    expect(store.categories).toEqual({ places: [], expenses: [] })
    expect(store.places[0]).toMatchObject({ categoryId: 'museum', category: 'Музеи' })
    expect(store.expenses[0]?.category).toBe('Еда')
  })

  it('loads every page and maps server records for the UI', async () => {
    mockCollections()
    const store = useTravelStore()
    await store.loadData(profile)
    expect(store.profile).toEqual({
      name: profile.name,
      email: profile.email,
      avatarColor: profile.avatarColor,
    })
    expect(store.trips[0]).toMatchObject({
      start: '2020-01-01',
      end: '2020-01-03',
      image: 'trip.jpg',
      archived: true,
    })
    expect(store.places[0]).toMatchObject({
      category: 'Музеи',
      coordinates: { latitude: 41.9, longitude: 12.5 },
    })
    expect(store.events[0]).toMatchObject({
      day: '2020-01-01',
      start: '10:00',
      end: '11:00',
      place: 'Музей',
    })
    expect(store.participants[0]).toMatchObject({ id: 'user', color: '#ffffff' })
    expect(store.expenses[0]).toMatchObject({ amount: 12.5, category: 'Еда' })
    expect(store.checklists.map((row) => row.tripId)).toEqual(['', 'trip'])
    expect(store.categories).toEqual({ expenses: ['Еда'], places: ['Музеи'] })
    expect(store.loaded).toBe(true)
    expect(store.loading).toBe(false)
    const calls = vi.mocked(apiModule.get).mock.calls.length
    await store.loadData(profile)
    expect(apiModule.get).toHaveBeenCalledTimes(calls)
    await store.loadData(profile, true)
    expect(vi.mocked(apiModule.get).mock.calls.length).toBeGreaterThan(calls)
  })

  it('does not replace existing collections when a refresh fails and allows retry', async () => {
    mockCollections()
    const store = useTravelStore()
    await store.loadData(profile)
    vi.mocked(apiModule.get).mockRejectedValue(new Error('Сеть недоступна'))
    await expect(store.loadData(profile, true)).rejects.toThrow('Сеть недоступна')
    expect(store.trips[0]?.id).toBe('trip')
    expect(store.error).toBe('Сеть недоступна')
    expect(store.loading).toBe(false)
    mockCollections()
    await store.loadData(profile, true)
    expect(store.error).toBe('')
  })

  it('deduplicates parallel loads and discards requests after logout', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    vi.mocked(apiModule.get).mockImplementation(async () => {
      await gate
      return { data: [], meta: { nextCursor: null } }
    })
    const store = useTravelStore()
    const first = store.loadData(profile)
    const second = store.loadData(profile)
    expect(apiModule.get).toHaveBeenCalledTimes(4)
    store.clearData()
    release()
    const results = await Promise.allSettled([first, second])
    expect(results.every((result) => result.status === 'rejected')).toBe(true)
    expect(store.profile.name).toBe('')
    expect(store.loaded).toBe(false)
    expect(store.loading).toBe(false)
  })

  it('clears the previous account before loading another account', async () => {
    mockCollections()
    const store = useTravelStore()
    await store.loadData(profile)
    vi.mocked(apiModule.get).mockResolvedValue({ data: [], meta: { nextCursor: null } })
    await store.loadData({ ...profile, id: 'other', name: 'Другой пользователь' })
    expect(store.trips).toEqual([])
    expect(store.checklists).toEqual([])
    expect(store.userId).toBe('other')
  })
})
