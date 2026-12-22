import { del, get, set, update } from 'idb-keyval'
import { ref, computed } from 'vue'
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
export const queueEdits = computed(() => offline.value || pending.value)
export function cloneLists(lists: Checklist[]): Checklist[] {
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
  store.$patch(data)
  pending.value = !!(await get<Change[]>(queueKey(id)))?.length
  offline.value = true
  return true
}

export async function editOffline(store: TravelStore, change: Change, lists: Checklist[]) {
  const id = store.userId
  if (store.loading || !id || localStorage.getItem(snapshot) !== id)
    throw new Error('Дождитесь загрузки данных.')
  await update<Change[]>(queueKey(id), (changes = []) => [...changes, change])
  if (id !== store.userId) return
  pending.value = true
  store.checklists = lists
}

export async function flushChanges(id: string) {
  if (navigator.locks) return navigator.locks.request(queueKey(id), () => sendChanges(id))
  return sendChanges(id)
}

async function sendChanges(id: string) {
  const key = queueKey(id)
  const changes = await get<Change[]>(key).catch(() => undefined)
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
