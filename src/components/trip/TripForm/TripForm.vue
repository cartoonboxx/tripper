<template>
  <Modal
    :open="open"
    :title="trip ? 'Редактировать поездку' : 'Новое путешествие'"
    @close="close">
    <form
      @submit.prevent="createOrSaveTrip"
      :class="sharedStyle.formStack">
      <Input
        v-model="form.name"
        label="Название поездки"
        placeholder="Например, выходные в Барселоне"
        :disabled="saving"
        minlength="2"
        maxlength="160"
        required />
      <Input
        v-model="form.country"
        label="Страна или регион"
        placeholder="Куда отправляемся?"
        required
        minlength="2"
        maxlength="160"
        :disabled="saving" />
      <div :class="sharedStyle.formRow">
        <Input
          v-model="form.start"
          label="Начало поездки"
          type="date"
          :disabled="saving"
          required />
        <Input
          v-model="form.end"
          label="Конец поездки"
          type="date"
          :disabled="saving"
          :min="form.start"
          required />
      </div>
      <Input
        v-model="form.notes"
        type="textarea"
        :disabled="saving"
        label="Заметки о поездке" />
      <PhotoUpload
        :disabled="saving"
        @upload="uploadPhoto"
        @remove="removePhoto"
        label="Обложка"
        preview-alt="Выбранная обложка"
        :image="form.image"
        :loading="imageLoading"
        :error="imageError" />
      <p
        v-if="error"
        :class="sharedStyle.errorText">
        {{ error }}
      </p>
      <div :class="sharedStyle.formActions">
        <Button
          variant="secondary"
          @click="close"
          :disabled="saving">
          Отмена
        </Button>
        <Button
          :disabled="saving || imageLoading"
          type="submit">
          <component
            :is="trip ? PhCheck : PhPlus"
            :size="16" />
          {{ trip ? 'Сохранить' : 'Создать поездку' }}
        </Button>
      </div>
    </form>
  </Modal>
</template>
<script lang="ts">
import sharedStyle from '@/styles/shared.module.scss'
import { defineComponent } from 'vue'
import { PhCheck, PhPlus } from '@phosphor-icons/vue'
import { Modal, Input, Button } from '@/components/ui'
import { uploadPhoto } from '@/api/media'
import PhotoUpload from '@/components/PhotoUpload/PhotoUpload.vue'
import { componentProps } from './TripForm.props.ts'
import { markRawValue } from '@/utils/markRawValue.ts'

export default defineComponent({
  name: 'TripForm',
  components: { Modal, Input, Button, PhotoUpload },
  props: componentProps,
  emits: ['close', 'saved'],
  data() {
    return {
      sharedStyle,
      error: '',
      saving: false,
      imageError: '',
      imageLoading: false,
      photoRequest: 0,
      form: {
        name: '',
        country: '',
        start: '',
        end: '',
        image: '',
        notes: '',
      },
      PhCheck: markRawValue(PhCheck),
      PhPlus: markRawValue(PhPlus),
    }
  },
  beforeUnmount() {
    this.photoRequest += 1
  },
  methods: {
    async uploadPhoto(event: Event) {
      if (this.saving || this.imageLoading) return
      const input = event.target as HTMLInputElement
      const file = input.files?.[0]
      input.value = ''
      if (!file) return
      const request = ++this.photoRequest
      const userId = this.$travelStore.userId
      this.imageLoading = true
      this.imageError = ''
      try {
        const photo = await uploadPhoto(file)
        if (request === this.photoRequest && userId === this.$travelStore.userId) {
          this.form.image = photo
        }
      } catch (error) {
        if (request === this.photoRequest) {
          this.imageError = error instanceof Error ? error.message : 'Не удалось загрузить фото.'
        }
      } finally {
        if (request === this.photoRequest) this.imageLoading = false
      }
    },
    removePhoto() {
      if (this.saving || this.imageLoading) return
      this.form.image = ''
      this.imageError = ''
    },

    close() {
      if (this.saving) return
      this.photoRequest += 1
      this.imageLoading = false
      this.$emit('close')
    },
    async createOrSaveTrip() {
      if (this.saving || this.imageLoading) return
      this.error = ''
      const name = this.form.name.trim()
      const country = this.form.country.trim()
      if (name.length < 2 || country.length < 2) {
        this.error = 'Укажите название поездки и страну: не менее 2 символов.'
        return
      }
      if (!this.form.start || !this.form.end || this.form.end < this.form.start) {
        this.error = 'Укажите даты поездки. Конец не может быть раньше начала.'
        return
      }
      this.saving = true
      try {
        const trip = await this.$travelStore.saveTrip(
          {
            name,
            country,
            startDate: this.form.start,
            endDate: this.form.end,
            notes: this.form.notes,
            photo: this.form.image,
          },
          this.trip?.id,
        )
        this.$utilsStore.notify(this.trip ? 'Поездка сохранена' : 'Поездка создана', 'success')
        this.$emit('saved', trip)
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось сохранить поездку.'
      } finally {
        this.saving = false
      }
    },
  },
  watch: {
    open: {
      handler(open: boolean) {
        this.photoRequest += 1
        this.imageLoading = false
        this.imageError = ''
        if (open) {
          Object.assign(
            this.form,
            {
              name: '',
              country: '',
              start: '',
              end: '',
              image: '',
              notes: '',
            },
            this.trip || {},
          )
          this.error = ''
        }
      },
      immediate: true,
    },
  },
})
</script>
