import type { App } from 'vue'
import type { Pinia } from 'pinia'
import { stores, type GlobalStores } from '@/stores'

export function installStores(app: App, pinia: Pinia) {
  for (const [name, useStore] of Object.entries(stores)) {
    Object.defineProperty(app.config.globalProperties, name, {
      get: () => useStore(pinia),
    })
  }
}

declare module 'vue' {
  // Extend Vue with the store registry so new entries are typed automatically.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface ComponentCustomProperties extends GlobalStores {}
}
