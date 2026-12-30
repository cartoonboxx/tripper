import { del, get, set, update } from 'idb-keyval'
import { ref } from 'vue'
import apiModule, { ApiError, type ApiResponse } from '@/api/apiModule'
import type { TravelState } from '@/types/travel.types'
import type { ApiProfile } from '@/types/travelApi.types'
import type { Checklist } from '@/types/trip.types'
import type { useTravelStore } from './travel'
import { useUtilsStore } from './utils'

interface Change {
  method: 'PATCH' | 'DELETE' | 'POST' | 'PUT'
  path: string
  body?: object
}

type TravelStore = ReturnType<typeof useTravelStore>
const snapshot = 'tripper:travel'
export const pending = ref(false)
export const offline = ref(!navigator.onLine)
export function shouldQueueEdits() {
  return offline.value || pending.value || !navigator.onLine
}

function cloneLists(lists: Checklist[]): Checklist[] {
  return lists.map((list) => ({ ...list, items: list.items.map((item) => ({ ...item })) }))
}
const queueKey = (id: string) => 'tripper:changes:' + id

export function deleteChanges(id: string) {
  if (typeof indexedDB !== 'undefined') void del(queueKey(id)).catch(() => {})
}

export function forgetTravel() {
  if (typeof indexedDB === 'undefined') return
  pending.value = false
  localStorage.removeItem(snapshot)
  void del(snapshot).catch(() => {})
}

export async function restoreTravel(store: TravelStore) {
  const id = localStorage.getItem(snapshot)
  if (!id || (store.userId && id !== store.userId)) return false
  const data = await get<TravelState>(snapshot)
  if (!data || data.userId !== id || localStorage.getItem(snapshot) !== id) return false
  const changes = await get<Change[]>(queueKey(id))
  if ((store.userId && store.userId !== id) || localStorage.getItem(snapshot) !== id) return false
  store.$patch(data)
  pending.value = !!changes?.length
  offline.value = true
  return true
}

let edits = Promise.resolve()

export function editOffline(store: TravelState, prepare: (lists: Checklist[]) => Change) {
  const id = store.userId
  const result = edits.then(() => saveEdit(store, id, prepare))
  edits = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

async function saveEdit(store: TravelState, id: string, prepare: (lists: Checklist[]) => Change) {
  if (store.loading || !id || store.userId !== id || localStorage.getItem(snapshot) !== id)
    throw new Error('Дождитесь загрузки данных.')
  const lists = cloneLists(store.checklists)
  const change = prepare(lists)
  await update<Change[]>(queueKey(id), (changes = []) => [...changes, change])
  if (id !== store.userId) throw new Error('Аккаунт изменился. Откройте чек-листы заново.')
  pending.value = true
  store.checklists = lists
  return lists
}

export async function flushChanges(id: string) {
  await edits
  if (navigator.locks) return navigator.locks.request(queueKey(id), () => sendChanges(id))
  return sendChanges(id)
}

async function sendChanges(id: string) {
  const key = queueKey(id)
  const changes = await get<Change[]>(key).catch((error) => {
    if (pending.value) throw error
    // Allow online use when the browser does not support persistent storage.
    return undefined
  })
  if (!changes?.length) {
    pending.value = false
    return
  }
  pending.value = true
  for (const change of changes) {
    try {
      await apiModule.request(change.method, change.path, change.body, {
        notify: false,
        headers: { 'X-Tripper-User': id },
      })
    } catch (error) {
      if (!(error instanceof ApiError) || ![404, 422].includes(error.status)) throw error
      if (error.status !== 404 || change.method !== 'DELETE')
        useUtilsStore().notify(
          'Чек-лист изменился на сервере. Не удалось применить одно из изменений.',
          'error',
        )
    }
    await update<Change[]>(key, (rows = []) => rows.slice(1))
  }
  pending.value = !!(await get<Change[]>(key))?.length
}

export function installOffline(store: TravelStore) {
  if (typeof indexedDB === 'undefined') return
  store.$subscribe((_mutation, state) => {
    if (!state.loaded || state.loading || !state.userId) return
    const copy = JSON.parse(JSON.stringify(state)) as TravelState
    localStorage.setItem(snapshot, state.userId)
    void set(snapshot, copy).catch(() =>
      useUtilsStore().notify('Не удалось сохранить данные на устройстве.', 'error'),
    )
  })
  window.addEventListener('offline', () => {
    offline.value = true
  })
  const reconnect = () => syncTravel(store)
  window.setInterval(reconnect, 60000)
  window.addEventListener('storage', (event) => {
    if (event.key === snapshot && store.userId && event.newValue !== store.userId) location.reload()
  })
  window.addEventListener('online', reconnect)
  window.addEventListener('focus', reconnect)
}

async function syncTravel(store: TravelStore) {
  if (!navigator.onLine || (!offline.value && !pending.value)) return
  if (store.loading) return
  if (!store.userId) {
    offline.value = false
    return
  }
  try {
    const profile = await apiModule.get<ApiResponse<ApiProfile>>('users/me', { notify: false })
    if (profile.data.id !== store.userId) {
      store.clearData()
      location.reload()
      return
    }
    await store.loadData(profile.data, true)
    offline.value = false
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      store.clearData()
      location.reload()
      return
    }
    useUtilsStore().notify(
      'Не удалось обновить данные. Повторите попытку при подключении.',
      'error',
    )
  }
}
