import { shallowRef, ref } from 'vue'
import { registerSW } from 'virtual:pwa-register'

interface InstallEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: string }>
}

export const installEvent = shallowRef<InstallEvent>()
export const installed = ref(
  window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone ||
    false,
)
export const updateReady = ref(false)
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installEvent.value = event as InstallEvent
})
window.addEventListener('appinstalled', () => {
  installed.value = true
  installEvent.value = undefined
})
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
