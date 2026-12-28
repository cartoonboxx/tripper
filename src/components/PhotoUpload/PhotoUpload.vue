<template>
  <div :class="style.photoSection">
    <label :for="inputId">{{ label }}</label>
    <div :class="style.photoContent">
      <input
        :id="inputId"
        ref="photoInput"
        type="file"
        :disabled="unavailable"
        accept="image/jpeg,image/png,image/webp"
        hidden
        @change="fileSelected" />
      <img
        v-if="image"
        :src="image"
        :alt="previewAlt"
        :class="style.photoPreview" />
      <button
        :disabled="unavailable"
        v-else
        type="button"
        :class="style.uploadCard"
        @click="choosePhoto">
        <span :class="style.uploadIcon"><PhImage :size="24" /></span>
        <span :class="style.uploadContent">
          <span :class="style.uploadLabel">Загрузить фото</span>
          <span :class="style.uploadHelp">JPG, PNG, WebP · до {{ maxPhotoSizeMb }} МБ</span>
        </span>
        <PhUploadSimple
          :size="20"
          :class="style.uploadArrow" />
      </button>
      <div
        v-if="image && !readonly"
        :class="style.photoActions">
        <Button
          :disabled="unavailable"
          variant="secondary"
          size="sm"
          @click="choosePhoto">
          <PhUploadSimple :size="16" />
          Заменить фото
        </Button>
        <Button
          :disabled="unavailable"
          variant="ghost"
          size="sm"
          @click="removePhoto">
          <PhTrash :size="16" />
          Удалить фото
        </Button>
      </div>
      <Button
        v-if="allowPaste && canReadClipboard && !readonly"
        :disabled="unavailable"
        variant="secondary"
        size="sm"
        @click="upload()">
        Вставить фото из буфера
      </Button>
      <p
        v-if="loading"
        :class="style.photoHelp">
        Загрузка фото…
      </p>
      <p
        v-if="error"
        :class="style.photoError">
        {{ error }}
      </p>
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent } from 'vue'
import { PhImage, PhTrash, PhUploadSimple } from '@phosphor-icons/vue'
import { Button } from '@/components/ui'
import { maxPhotoSizeMb, uploadPhoto } from '@/api/media'
import { createId } from '@/utils/createId'
import style from './PhotoUpload.module.scss'

export default defineComponent({
  name: 'PhotoUpload',
  components: { Button, PhImage, PhTrash, PhUploadSimple },
  props: {
    allowPaste: Boolean,
    image: { type: String, default: '' },
    label: { type: String, default: 'Фото' },
    previewAlt: { type: String, default: 'Выбранное фото' },
    readonly: { type: Boolean },
    disabled: { type: Boolean, default: false },
  },
  emits: ['update:image', 'loading'],
  data() {
    return {
      style,
      maxPhotoSizeMb,
      inputId: createId('photo'),
      canReadClipboard: typeof navigator.clipboard?.read === 'function',
      error: '',
      loading: false,
      disposed: false,
    }
  },
  computed: {
    unavailable(): boolean {
      return this.readonly || this.disabled || this.loading
    },
  },
  mounted() {
    if (this.allowPaste) this.$el.closest('dialog')?.addEventListener('paste', this.pastePhoto)
  },
  beforeUnmount() {
    this.disposed = true
    this.$el.closest('dialog')?.removeEventListener('paste', this.pastePhoto)
  },
  methods: {
    fileSelected(event: Event) {
      const input = event.target as HTMLInputElement
      const file = input.files?.[0]
      input.value = ''
      if (!file || this.unavailable) return
      this.upload(file)
    },
    pastePhoto(event: ClipboardEvent) {
      if (this.unavailable || event.defaultPrevented) return
      const file = Array.from(event.clipboardData?.files ?? []).find((file) =>
        file.type.startsWith('image/'),
      )
      if (!file) return
      event.preventDefault()
      this.upload(file)
    },
    async readClipboard() {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const type = item.types.find((type) => type.startsWith('image/'))
        if (!type) continue
        const blob = await item.getType(type)
        return new File([blob], 'photo.' + type.slice(6), { type })
      }
    },
    async upload(file?: File) {
      if (this.unavailable) return
      const userId = this.$travelStore.userId
      this.error = ''
      this.loading = true
      this.$emit('loading', true)
      try {
        if (!file) file = await this.readClipboard()
        if (!file) {
          this.error = 'В буфере обмена нет изображения.'
          return
        }
        if (this.disposed || userId !== this.$travelStore.userId) return
        const photo = await uploadPhoto(file)
        if (!this.disposed && userId === this.$travelStore.userId) this.$emit('update:image', photo)
      } catch (error) {
        if (!file)
          this.error = 'Не удалось прочитать буфер обмена. Разрешите доступ или выберите файл.'
        else this.error = error instanceof Error ? error.message : 'Не удалось загрузить фото.'
      } finally {
        this.loading = false
        if (!this.disposed) this.$emit('loading', false)
      }
    },
    removePhoto() {
      this.error = ''
      this.$emit('update:image', '')
    },
    choosePhoto() {
      if (this.unavailable) return
      ;(this.$refs.photoInput as HTMLInputElement | undefined)?.click()
    },
  },
})
</script>
