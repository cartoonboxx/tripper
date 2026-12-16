import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'
import { mapChecklist } from '@/api/travel'

const row = {
  id: 'list',
  title: 'Документы',
  tripId: null,
  items: [
    { id: 'passport', title: 'Паспорт', checked: true, position: 0 },
    { id: 'tickets', title: 'Билеты', checked: false, position: 1 },
  ],
}
beforeEach(() => {
  setActivePinia(createPinia())
  useTravelStore().checklists = []
})
afterEach(() => vi.restoreAllMocks())

it('creates and renames lists using server IDs and preserves items', async () => {
  const post = vi.spyOn(apiModule, 'post').mockResolvedValue({ data: row })
  const patch = vi
    .spyOn(apiModule, 'patch')
    .mockResolvedValue({ data: { ...row, title: 'В дорогу' } })
  const store = useTravelStore()
  await store.saveChecklist(' Документы ')
  expect(post).toHaveBeenCalledWith(
    'checklists',
    { title: 'Документы', tripId: null },
    { notify: false },
  )
  await store.saveChecklist(' В дорогу ', null, 'list')
  expect(patch).toHaveBeenCalledWith('checklists/list', { title: 'В дорогу' }, { notify: false })
  expect(store.checklists).toEqual([{ ...mapChecklist(row), title: 'В дорогу' }])
})

it('copies a personal list into a trip without changing its source', async () => {
  const store = useTravelStore()
  store.setChecklist(row)
  const copy = {
    ...row,
    id: 'copy',
    tripId: 'trip',
    items: row.items.map((item) => ({ ...item, id: `copy-${item.id}`, checked: false })),
  }
  const post = vi.spyOn(apiModule, 'post').mockResolvedValue({ data: copy })
  await store.copyChecklist('list', 'trip')
  expect(post).toHaveBeenCalledWith('checklists/list/copy', { tripId: 'trip' }, { notify: false })
  expect(store.checklists[0]).toEqual(mapChecklist(row))
  expect(store.checklists[1]).toEqual(mapChecklist(copy))
})

it('adds, renames, checks, reorders and removes items with server responses', async () => {
  const store = useTravelStore()
  store.setChecklist(row)
  const item = { id: 'new', title: 'Зарядка', checked: false }
  vi.spyOn(apiModule, 'post').mockResolvedValue({ data: item })
  await store.addChecklistItem('list', 'Зарядка')
  const patch = vi
    .spyOn(apiModule, 'patch')
    .mockResolvedValue({ data: { ...item, title: 'Пауэрбанк', checked: true } })
  await store.updateChecklistItem('list', 'new', { title: 'Пауэрбанк', checked: true })
  expect(patch).toHaveBeenCalledWith(
    'checklists/list/items/new',
    { title: 'Пауэрбанк', checked: true },
    { notify: false },
  )
  expect(store.checklists[0]?.items[2]).toMatchObject({ title: 'Пауэрбанк', checked: true })
  const ordered = {
    ...row,
    items: [
      { ...item, title: 'Пауэрбанк', checked: true, position: 0 },
      { ...row.items[1]!, position: 1 },
      { ...row.items[0]!, position: 2 },
    ],
  }
  const put = vi.spyOn(apiModule, 'put').mockResolvedValue({ data: ordered })
  await store.reorderChecklistItems('list', ['new', 'tickets', 'passport'])
  expect(put).toHaveBeenCalledWith(
    'checklists/list/item-order',
    { itemIds: ['new', 'tickets', 'passport'] },
    { notify: false },
  )
  expect(store.checklists[0]?.items.map((item) => item.id)).toEqual(['new', 'tickets', 'passport'])
  const remove = vi.spyOn(apiModule, 'delete').mockResolvedValue(undefined)
  await store.deleteChecklistItem('list', 'new')
  expect(remove).toHaveBeenLastCalledWith('checklists/list/items/new', { notify: false })
  expect(store.checklists[0]?.items.map((item) => item.id)).toEqual(['tickets', 'passport'])
  await store.deleteChecklist('list')
  expect(remove).toHaveBeenLastCalledWith('checklists/list', { notify: false })
  expect(store.checklists).toEqual([])
})

it('preserves local data on failed mutations', async () => {
  const store = useTravelStore()
  store.setChecklist(row)
  vi.spyOn(apiModule, 'post').mockRejectedValue(new Error('Ошибка'))
  vi.spyOn(apiModule, 'patch').mockRejectedValue(new Error('Ошибка'))
  vi.spyOn(apiModule, 'put').mockRejectedValue(new Error('Ошибка'))
  vi.spyOn(apiModule, 'delete').mockRejectedValue(new Error('Ошибка'))
  await expect(store.saveChecklist('Новый')).rejects.toThrow('Ошибка')
  await expect(store.addChecklistItem('list', 'Новый')).rejects.toThrow('Ошибка')
  await expect(store.updateChecklistItem('list', 'passport', { checked: false })).rejects.toThrow(
    'Ошибка',
  )
  await expect(store.deleteChecklistItem('list', 'passport')).rejects.toThrow('Ошибка')
  await expect(store.reorderChecklistItems('list', ['tickets', 'passport'])).rejects.toThrow(
    'Ошибка',
  )
  await expect(store.deleteChecklist('list')).rejects.toThrow('Ошибка')
  expect(store.checklists).toEqual([mapChecklist(row)])
})

it('does not apply saved records after switching accounts', async () => {
  const store = useTravelStore()
  store.userId = 'user'
  vi.spyOn(apiModule, 'post').mockImplementation(async () => {
    store.clearData()
    return { data: row }
  })
  await expect(store.saveChecklist('Документы')).rejects.toThrow('Аккаунт изменился')
  expect(store.checklists.some((list) => list.id === 'list')).toBe(false)
})
