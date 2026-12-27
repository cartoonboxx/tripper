import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTravelStore } from '@/stores/travel'
import { initialChecklists } from '@/data/trips.data'

beforeEach(() => setActivePinia(createPinia()))

describe('travel data', () => {
  it('marks linked places only when an event ends, including overnight events', () => {
    const store = useTravelStore()
    const event = {
      id: 'one',
      tripId: 'trip',
      title: 'Вечер',
      day: '2026-12-27',
      start: '22:00',
      end: '23:00',
      place: 'Парк',
      placeId: 'park',
      description: '',
      image: '',
    }
    store.events = [
      event,
      { ...event, id: 'two', placeId: 'other', endDay: '2026-12-28', end: '01:00' },
      { ...event, id: 'three', day: '2026-12-29' },
    ]
    expect(store.visitedPlaceIds(Date.parse('2026-12-27T22:59'))).toEqual(new Set())
    expect(store.visitedPlaceIds(Date.parse('2026-12-27T23:00'))).toEqual(new Set(['park']))
    expect(store.visitedPlaceIds(Date.parse('2026-12-28T01:00'))).toEqual(
      new Set(['park', 'other']),
    )
  })
  it('starts with no personal records and keeps the default checklists', () => {
    const store = useTravelStore()
    for (const records of [
      store.trips,
      store.events,
      store.places,
      store.expenses,
      store.participants,
    ])
      expect(records).toEqual([])
    expect(store.profile).toEqual({ name: '', email: '', avatarColor: '#e9dfcf' })
    expect(store.checklists).toHaveLength(10)
    expect(
      store.checklists.every(
        (list) =>
          list.tripId === '' && list.items.length > 0 && list.items.every((item) => !item.checked),
      ),
    ).toBe(true)
  })
  it('accepts loaded records and sorts trips without changing the source order', () => {
    const store = useTravelStore()
    const trip = {
      id: 'later',
      name: 'Поездка',
      country: '',
      start: '2027-02-01',
      end: '2027-02-02',
      image: '',
      status: 'upcoming' as const,
      archived: false,
      notes: '',
      role: 'organizer' as const,
    }
    store.trips = [trip, { ...trip, id: 'earlier', start: '2027-01-01', end: '2027-01-02' }]
    store.profile = { name: 'Пользователь', email: 'user@example.test', avatarColor: '#e9dfcf' }
    expect(store.sortedTrips.map((trip) => trip.id)).toEqual(['earlier', 'later'])
    expect(store.trips.map((trip) => trip.id)).toEqual(['later', 'earlier'])
    expect(store.profile.name).toBe('Пользователь')
  })
  it('keeps checklist and category defaults independent from store edits and resets', () => {
    const store = useTravelStore()
    store.checklists[0]!.items[0]!.checked = true
    store.categories.places.push('Своя категория')
    expect(initialChecklists[0]!.items[0]!.checked).toBe(false)
    store.$reset()
    expect(store.checklists[0]!.items[0]!.checked).toBe(false)
    expect(store.categories.places).not.toContain('Своя категория')
  })
  it('keeps selection helpers available without changing data', () => {
    const store = useTravelStore()
    const before = JSON.stringify(store.$state)
    store.members('florence')
    store.placesForTrip('florence')
    store.tripsForPlace('missing-place')
    expect(
      store.imageForEvent({
        id: 'event',
        tripId: 'trip',
        day: '2026-12-10',
        title: 'Событие',
        start: '10:00',
        end: '11:00',
        place: '',
        description: '',
        image: '',
      }),
    ).toBe('')
    store.categoryOptions('places')
    expect(JSON.stringify(store.$state)).toBe(before)
  })
})
