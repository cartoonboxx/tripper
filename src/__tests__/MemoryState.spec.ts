import { afterEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTravelStore } from '@/stores/travel'
import { initialTrips } from '@/data/trips.data'

afterEach(() => vi.restoreAllMocks())

it('never reads or writes browser storage when loading and viewing data', () => {
  const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('Storage disabled')
  })
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Storage disabled')
  })
  setActivePinia(createPinia())
  const store = useTravelStore()
  expect(store.sortedTrips.length).toBeGreaterThan(0)
  store.categoryOptions('places')
  store.members('florence')
  expect(read).not.toHaveBeenCalled()
  expect(write).not.toHaveBeenCalled()
})

it('ignores existing current and legacy browser data', () => {
  localStorage.setItem('tripper:profile', JSON.stringify({ name: 'Old', email: 'old@example.com' }))
  localStorage.setItem('tripplan:trips', '[]')
  setActivePinia(createPinia())
  expect(useTravelStore().profile.name).toBe('Александр')
  expect(useTravelStore().trips).toEqual(initialTrips)
  localStorage.clear()
})
