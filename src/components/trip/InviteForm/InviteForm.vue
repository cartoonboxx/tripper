<template>
  <Modal
    :open="open"
    title="Путешествовать лучше вместе"
    @close="$emit('close')">
    <div
      v-if="!invitation"
      :class="sharedStyle.formStack">
      <p :class="sharedStyle.subtle">
        По ссылке смогут присоединиться до 10 человек. Она действует 7 дней.
      </p>
      <Button
        :disabled="busy"
        @click="createInvitation">
        {{ busy ? 'Создаём ссылку…' : 'Создать ссылку' }}
      </Button>
    </div>
    <template v-else>
      <p :class="sharedStyle.subtle">
        До {{ invitation.maxUses }} человек · Действует до {{ expiration }}
      </p>
      <div :class="style.inviteTabs">
        <Tab
          variant="line"
          :active="mode === 'link'"
          @click="mode = 'link'">
          <PhLink :size="16" />
          Ссылка
        </Tab>
        <Tab
          variant="line"
          :active="mode === 'qr'"
          @click="showQr">
          <PhQrCode :size="16" />
          QR-код
        </Tab>
      </div>
      <div
        v-if="mode === 'link'"
        :class="sharedStyle.formStack">
        <Input
          :model-value="invitation.url"
          label="Ссылка-приглашение"
          readonly />
        <Button
          :disabled="busy"
          @click="copyLink"
          variant="secondary">
          <PhCopy :size="16" />
          Скопировать ссылку
        </Button>
      </div>
      <div
        v-else
        :class="style.qrPreview">
        <img
          v-if="qr"
          :src="qr"
          alt="QR-код приглашения в поездку"
          width="240"
          height="240" />
        <p :class="sharedStyle.subtle">Отсканируйте, чтобы открыть приглашение</p>
      </div>
      <Button
        :class="style.revoke"
        :disabled="busy"
        variant="ghost"
        @click="revokeInvitation">
        Отозвать ссылку
      </Button>
    </template>
    <div :class="style.inviteAccess">
      <span :class="[style.softIcon, sharedStyle.softIcon]">
        <PhLockKey :size="18" />
      </span>
      <div>
        <strong>Доступ только для просмотра</strong>
        <p>Участники видят план, места и информацию. Изменять общий план может организатор.</p>
      </div>
    </div>
    <p
      v-if="error"
      :class="sharedStyle.errorText">
      {{ error }}
    </p>
  </Modal>
</template>
<script lang="ts">
import style from './InviteForm.module.scss'
import sharedStyle from '@/styles/shared.module.scss'
import { defineComponent } from 'vue'
import QRCode from 'qrcode'
import apiModule, { ApiError } from '@/api/apiModule'
import type { ApiInvitation } from '@/types/travelApi.types'
import { PhCopy, PhLink, PhLockKey, PhQrCode } from '@phosphor-icons/vue'
import { Modal, Tab, Input, Button } from '@/components/ui'
import { useTravelStore } from '@/stores/travel.ts'
import { componentProps } from './InviteForm.props.ts'
import { markRawValue } from '@/utils/markRawValue.ts'

export default defineComponent({
  name: 'InviteForm',
  components: { PhCopy, PhLink, PhLockKey, PhQrCode, Modal, Tab, Input, Button },
  props: componentProps,
  emits: ['close'],
  data() {
    return {
      sharedStyle,
      style,
      invitation: null as ApiInvitation | null,
      busy: false,
      mode: 'link',
      qr: '',
      error: '',
      PhCopy: markRawValue(PhCopy),
      PhLink: markRawValue(PhLink),
      PhLockKey: markRawValue(PhLockKey),
      PhQrCode: markRawValue(PhQrCode),
    }
  },
  computed: {
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
    storageKey() {
      return `tripper:invitation:${this.store.userId}:${this.tripId}`
    },
    expiration() {
      if (!this.invitation) return ''
      return new Date(this.invitation.expiresAt).toLocaleString('ru-RU', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    },
  },
  watch: {
    open: { immediate: true, handler: 'restoreInvitation' },
  },
  methods: {
    async restoreInvitation() {
      if (!this.open || this.busy) return
      this.error = ''
      this.mode = 'link'
      this.qr = ''
      let saved: ApiInvitation | null
      try {
        saved = JSON.parse(sessionStorage.getItem(this.storageKey) || 'null')
      } catch {
        saved = this.invitation
      }
      this.invitation = null
      if (!saved || saved.tripId !== this.tripId) return
      if (typeof saved.url !== 'string') return
      const token = saved.url.split('/join/')[1]
      if (!token || !/^[a-f0-9]{64}$/.test(token) || Date.parse(saved.expiresAt) <= Date.now()) {
        this.saveInvitation(null)
        return
      }
      this.invitation = saved
      this.busy = true
      try {
        await apiModule.get(`invitations/${token}`, { notify: false })
      } catch (error) {
        if (error instanceof ApiError && [404, 410].includes(error.status)) {
          this.saveInvitation(null)
        } else {
          this.error = 'Не удалось проверить срок действия ссылки.'
        }
      } finally {
        this.busy = false
      }
    },
    saveInvitation(invitation: ApiInvitation | null) {
      this.invitation = invitation
      this.mode = 'link'
      this.qr = ''
      try {
        if (invitation) sessionStorage.setItem(this.storageKey, JSON.stringify(invitation))
        else sessionStorage.removeItem(this.storageKey)
      } catch {
        this.error = 'Браузер не позволяет сохранить ссылку в этой вкладке.'
      }
    },
    async createInvitation() {
      if (this.busy || this.invitation) return
      this.busy = true
      this.error = ''
      try {
        const invitation = await this.store.createInvitation(this.tripId)
        this.saveInvitation(invitation)
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось создать ссылку.'
      } finally {
        this.busy = false
      }
    },
    async revokeInvitation() {
      if (this.busy || !this.invitation) return
      this.busy = true
      this.error = ''
      try {
        await this.store.revokeInvitation(this.tripId, this.invitation.id)
        this.saveInvitation(null)
        this.$utilsStore.notify('Ссылка отозвана', 'success')
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось отозвать ссылку.'
      } finally {
        this.busy = false
      }
    },
    async copyLink() {
      if (!this.invitation) return
      this.error = ''
      try {
        await navigator.clipboard.writeText(this.invitation.url)
        this.$utilsStore.notify('Ссылка скопирована', 'success')
      } catch {
        this.error = 'Скопируйте ссылку вручную из поля выше.'
      }
    },
    async showQr() {
      if (!this.invitation || this.busy) return
      this.error = ''
      try {
        this.qr = await QRCode.toDataURL(this.invitation.url, { width: 480 })
        this.mode = 'qr'
      } catch {
        this.error = 'Не удалось создать QR-код. Поделитесь ссылкой.'
      }
    },
  },
})
</script>
