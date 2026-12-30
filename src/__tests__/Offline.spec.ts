import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { get, update } from 'idb-keyval'
import { flushChanges, offline, pending, restoreTravel } from '@/stores/offline'
import { useTravelStore } from '@/stores/travel'

vi.mock('idb-keyval')

beforeEach(() => {
  setActivePinia(createPinia())
  const store = useTravelStore()
  store.userId = 'user'
  store.checklists = [{ id: 'list', title: 'Список', tripId: '', items: [] }]
  localStorage.setItem('tripper:travel', store.userId)
  offline.value = true
})

afterEach(() => {
  vi.resetAllMocks()
  localStorage.removeItem('tripper:travel')
  offline.value = false
  pending.value = false
})

it('preserves both edits when two items are added together', async () => {
  const store = useTravelStore()
  await Promise.all([store.addChecklistItem('list', 'A'), store.addChecklistItem('list', 'B')])
  expect(store.checklists[0]?.items.map((item) => item.title)).toEqual(['A', 'B'])
  expect(update).toHaveBeenCalledTimes(2)
  expect(pending.value).toBe(true)
})

it('discards failed writes and continues with the next edit', async () => {
  const store = useTravelStore()
  vi.mocked(update).mockRejectedValueOnce(new Error('quota'))
  await expect(store.addChecklistItem('list', 'A')).rejects.toThrow('quota')
  expect(pending.value).toBe(false)
  await store.addChecklistItem('list', 'B')
  expect(store.checklists[0]?.items.map((item) => item.title)).toEqual(['B'])
})

it('rejects a stale snapshot when the account changes while reading the queue', async () => {
  const store = useTravelStore()
  vi.mocked(get)
    .mockResolvedValueOnce({ userId: 'user', loaded: true })
    .mockImplementationOnce(async () => {
      store.userId = 'other'
      return [{}]
    })
  expect(await restoreTravel(store)).toBe(false)
  expect(store.loaded).toBe(false)
  expect(pending.value).toBe(false)
})

it('keeps unsynced edits pending when the queue cannot be read', async () => {
  pending.value = true
  vi.mocked(get).mockRejectedValueOnce(new Error('storage unavailable'))
  await expect(flushChanges('user')).rejects.toThrow('storage unavailable')
  expect(pending.value).toBe(true)
})
