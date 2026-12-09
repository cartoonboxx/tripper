import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTravelStore } from '@/stores/travel'
import { initialTrips } from '@/data/trips.data'

beforeEach(() => setActivePinia(createPinia()))

describe('read-only travel data', () => {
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
    expect(() => {
      store.trips[0]!.notes = 'changed'
    }).toThrow(TypeError)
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
    store.tripsForPlace(store.places[0]!.id)
    store.imageForEvent(store.events[0]!)
    store.categoryOptions('places')
    expect(JSON.stringify(store.$state)).toBe(before)
  })
})
