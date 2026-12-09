<template>
  <Modal
    :open="open"
    title="Путешествовать лучше вместе"
    @close="$emit('close')">
    <p :class="sharedStyle.subtle">Пригласите близких посмотреть маршрут и планы поездки.</p>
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
        @click="mode = 'qr'">
        <PhQrCode :size="16" />
        QR-код
      </Tab>
    </div>
    <div
      v-if="mode === 'link'"
      :class="sharedStyle.formStack">
      <Input
        :model-value="link"
        label="Ссылка-приглашение"
        readonly>
        <template #suffix>
          <Button
            disabled
            variant="ghost"
            icon-only>
            <PhCopy :size="16" />
          </Button>
        </template>
      </Input>
      <Button
        disabled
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
    link() {
      return ''
    },
  },
  methods: {},
})
</script>
