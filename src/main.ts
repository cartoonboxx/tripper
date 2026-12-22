import { installOffline } from '@/stores/offline'
import { useTravelStore } from '@/stores/travel'
import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import AppLink from '@/components/navigation/AppLink.vue'
import router from './router'
import { installStores } from '@/plugins/stores'

const app = createApp(App)

const pinia = createPinia()
app.use(pinia)
app.use(installStores, pinia)
installOffline(useTravelStore(pinia))
app.use(router)
app.component('AppLink', AppLink)

app.mount('#app')
document.querySelector('#app')?.removeAttribute('data-v-app')

import './styles/main.scss'
