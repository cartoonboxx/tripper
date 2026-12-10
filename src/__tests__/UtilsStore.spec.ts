import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUtilsStore } from '@/stores/utils'
import { useTravelStore } from '@/stores/travel'

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('notifications', () => {
  it('owns toast state separately from travel data and dismisses automatically', () => {
    const store = useUtilsStore()
    expect(useTravelStore()).not.toHaveProperty('toast')
    expect(useTravelStore()).not.toHaveProperty('notify')
    store.notify('Сохранено', 'success')
    expect(store.toast).toBe('Сохранено')
    expect(store.toastVariant).toBe('success')
    vi.advanceTimersByTime(3500)
    expect(store.toast).toBe('')
  })

  it('resets the timeout for repeated notifications, including identical messages', () => {
    const store = useUtilsStore()
    store.notify('Ошибка', 'error')
    const first = store.notificationId
    vi.advanceTimersByTime(3000)
    store.notify('Ошибка', 'error')
    expect(store.notificationId).toBeGreaterThan(first)
    vi.advanceTimersByTime(500)
    expect(store.toast).toBe('Ошибка')
    vi.advanceTimersByTime(3000)
    expect(store.toast).toBe('')
  })

  it('can dismiss a notification and ignores empty messages', () => {
    const store = useUtilsStore()
    store.notify('Сообщение')
    store.clearNotification()
    expect(store.toast).toBe('')
    expect(vi.getTimerCount()).toBe(0)
    store.notify('   ')
    expect(store.toast).toBe('')
    expect(vi.getTimerCount()).toBe(0)
  })
})
