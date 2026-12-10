import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTravelStore } from '@/stores/travel'
import { initialTrips } from '@/data/trips.data'

beforeEach(() => setActivePinia(createPinia()))

describe('read-only travel data', () => {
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
    expect(store.profile).toEqual({ name: '', email: '' })
    expect(store.checklists).toHaveLength(10)
    expect(
      store.checklists.every(
        (list) =>
          list.tripId === '' && list.items.length > 0 && list.items.every((item) => !item.checked),
      ),
    ).toBe(true)
  })
  it('sorts trips without changing the source order', () => {
    const store = useTravelStore()
    expect(store.sortedTrips.map((trip) => trip.start)).toEqual(
      initialTrips.map((trip) => trip.start).sort(),
    )
    expect(store.trips).toEqual(initialTrips)
  })
  it('has no local mutation actions', () => {
    const store = useTravelStore()
    for (const action of [
      'changePassword',
      'addCategory',
      'removeCategory',
      'copyChecklistToTrip',
      'removePlace',
      'moveEvent',
      'swapEvents',
    ])
      expect(store).not.toHaveProperty(action)
    expect(store).not.toHaveProperty('session')
    expect(store).not.toHaveProperty('passwordCredential')
  })
  it('protects nested records and arrays against accidental writes', () => {
    const store = useTravelStore()
    expect(Object.isFrozen(store.trips)).toBe(true)
    expect(() => {
      store.trips.push({ ...store.trips[0]!, id: 'new' })
    }).toThrow(TypeError)
    expect(() => {
      store.checklists[0]!.items[0]!.checked = true
    }).toThrow(TypeError)
    expect(() => {
      store.profile.name = 'changed'
    }).toThrow(TypeError)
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
