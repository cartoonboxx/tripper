import { ref } from 'vue'
import { registerSW } from 'virtual:pwa-register'

export const updateReady = ref(false)
export const applyUpdate = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateReady.value = true
  },
  onRegisteredSW(_url, registration) {
    if (!registration) return
    window.addEventListener('focus', () => {
      if (navigator.onLine) void registration.update().catch(() => {})
    })
  },
})
