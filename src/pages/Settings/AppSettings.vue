<template>
  <Card :class="style.settingsCard">
    <div :class="style.settingsSectionTitle">
      <PhDeviceMobile :size="19" />
      <h3>Приложение Tripper</h3>
    </div>
    <div :class="style.appActions">
      <p v-if="installed">Tripper установлен на этом устройстве.</p>
      <Button
        v-else
        @click="install">
        Установить приложение
      </Button>
      <p v-if="instructions && !installed">{{ instructions }}</p>
      <p>
        Поездки и планы дней сохраняются на этом устройстве до выхода из аккаунта. Без интернета
        можно редактировать чек-листы.
      </p>
      <p>Напоминание за день до поездки</p>
      <Button
        v-if="key"
        :disabled="busy"
        @click="togglePush">
        {{ subscribed ? 'Отключить уведомления' : 'Включить уведомления' }}
      </Button>
      <p v-else>{{ status }}</p>
      <p v-if="error">{{ error }}</p>
    </div>
  </Card>
</template>
<script lang="ts">
import { defineComponent } from 'vue'
import { PhDeviceMobile } from '@phosphor-icons/vue'
import { Card, Button } from '@/components/ui'
import { installed, installEvent } from '@/pwa'
import apiModule from '@/api/apiModule'
import style from './SettingsPage.module.scss'

export default defineComponent({
  name: 'AppSettings',
  components: { Card, Button, PhDeviceMobile },
  data() {
    return {
      style,
      installed,
      instructions: '',
      key: '',
      subscribed: false,
      busy: false,
      error: '',
      status: 'Уведомления недоступны на этом устройстве.',
    }
  },
  async mounted() {
    if (
      !('PushManager' in window) ||
      !('serviceWorker' in navigator) ||
      !('Notification' in window)
    )
      return
    try {
      const registration = await navigator.serviceWorker.getRegistration()
      if (!registration?.active) return
      const config = await apiModule.get<{ publicKey: string; subscribed: boolean }>('push', {
        notify: false,
      })
      this.subscribed = config.subscribed && !!(await registration.pushManager.getSubscription())
      this.key = config.publicKey
      this.status = 'Уведомления ещё не настроены на сервере.'
    } catch {
      this.status = 'Не удалось проверить настройки уведомлений.'
    }
  },
  methods: {
    async install() {
      const event = installEvent.value
      if (event) {
        await event.prompt()
        await event.userChoice
        installEvent.value = undefined
      } else if (
        /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      ) {
        this.instructions =
          'В Safari нажмите «Поделиться» → «На экран Домой». Включите «Открывать как веб-приложение» и нажмите «Добавить».'
      } else {
        this.instructions =
          'Откройте меню браузера и выберите «Установить приложение» или «Добавить на главный экран».'
      }
    },
    async togglePush() {
      this.busy = true
      this.error = ''
      try {
        if (!this.subscribed && (await Notification.requestPermission()) !== 'granted') {
          this.error = 'Разрешите уведомления в настройках устройства.'
          return
        }
        const registration = await navigator.serviceWorker.ready
        if (this.subscribed) {
          await apiModule.delete('push', { notify: false })
          this.subscribed = false
          const subscription = await registration.pushManager.getSubscription()
          await subscription?.unsubscribe()
        } else {
          const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: this.key,
          })
          const { endpoint, keys } = subscription.toJSON()
          await apiModule.put('push', { endpoint, keys }, { notify: false })
          this.subscribed = true
        }
      } catch {
        this.error = 'Не удалось изменить настройки уведомлений.'
      } finally {
        this.busy = false
      }
    },
  },
})
</script>
