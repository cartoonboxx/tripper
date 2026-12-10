import { defineStore } from 'pinia'
import type { ToastVariant } from '@/types/notification.types'

const timers = new WeakMap<object, ReturnType<typeof setTimeout>>()

export const useUtilsStore = defineStore('utils', {
  state: () => ({
    toast: '',
    toastVariant: 'info' as ToastVariant,
    notificationId: 0,
  }),
  actions: {
    notify(message: string, variant: ToastVariant = 'info') {
      this.clearNotification()
      if (!message.trim()) return
      this.toast = message
      this.toastVariant = variant
      this.notificationId++
      timers.set(
        this,
        setTimeout(() => this.clearNotification(), 3500),
      )
    },
    clearNotification() {
      clearTimeout(timers.get(this))
      timers.delete(this)
      this.toast = ''
    },
  },
})
