<template>
  <Modal
    :open="open"
    :title="event ? 'Редактирование' : 'Добавление'"
    @close="close">
    <form
      @submit.prevent="createOrSaveEvent"
      :class="sharedStyle.formStack">
      <Input
        v-model="form.title"
        label="Название"
        placeholder="Что запланируем?"
        maxlength="160"
        :disabled="saving"
        required />
      <div :class="sharedStyle.formRow">
        <Input
          v-model="form.day"
          label="Дата начала"
          type="date"
          :min="trip?.start"
          :max="trip?.end"
          :disabled="saving"
          required />
        <Input
          v-model="form.endDay"
          label="Дата окончания"
          type="date"
          :min="form.day"
          :max="trip?.end"
          :disabled="saving"
          required />
      </div>
      <div :class="sharedStyle.formRow">
        <Input
          :model-value="form.start"
          @update:model-value="updateStart"
          label="Начало"
          type="time"
          :disabled="saving"
          required />
        <Input
          v-model="form.end"
          label="Окончание"
          type="time"
          :disabled="saving"
          required />
      </div>
      <p
        v-if="form.endDay > form.day"
        :class="sharedStyle.formHelp">
        Окончание в другой день.
      </p>
      <Select
        v-model="selectedPlaceId"
        label="Место"
        :disabled="saving"
        :options="places" />
      <Input
        v-model="form.description"
        type="textarea"
        :disabled="saving"
        label="Описание"
        placeholder="Билеты, заметки, важные детали…" />
      <PhotoUpload
        :disabled="saving"
        @upload="uploadPhoto"
        @remove="removePhoto"
        label="Фото события"
        preview-alt="Фото события"
        :image="form.image"
        :loading="imageLoading"
        :error="imageError" />
      <p
        v-if="selectedPlace?.image && !form.image"
        :class="sharedStyle.formHelp">
        Если не загрузить фото события, используется фото места «{{ selectedPlace.name }}».
      </p>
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
          type="submit"
          :disabled="saving || imageLoading">
          {{ event ? 'Сохранить' : 'Добавить' }}
        </Button>
      </div>
    </form>
  </Modal>
</template>
<script lang="ts">
import sharedStyle from '@/styles/shared.module.scss'
import { defineComponent } from 'vue'
import { Modal, Input, Select, Button } from '@/components/ui'
import { useTravelStore } from '@/stores/travel.ts'
import { uploadPhoto } from '@/api/media'
import PhotoUpload from '@/components/PhotoUpload/PhotoUpload.vue'
import { componentProps } from './EventForm.props.ts'

export default defineComponent({
  name: 'EventForm',
  components: { Modal, Input, Select, Button, PhotoUpload },
  props: componentProps,
  emits: ['close', 'saved'],
  data() {
    return {
      sharedStyle,
      selectedPlaceId: '',
      imageError: '',
      imageLoading: false,
      photoRequest: 0,
      error: '',
      saving: false,
      form: {
        title: '',
        day: '',
        endDay: '',
        start: '10:00',
        end: '11:00',
        place: '',
        description: '',
        image: '',
      },
    }
  },
  computed: {
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
    trip() {
      return this.store.trips.find((t) => t.id === this.tripId)
    },
    places() {
      const options = [
        { label: 'Без привязки к месту', value: '' },
        ...this.store.places.map((place) => ({
          label: this.store.places.some(
            (other) => other.id !== place.id && other.name === place.name,
          )
            ? `${place.name} · ${place.address || place.category}`
            : place.name,
          value: place.id,
        })),
      ]
      if (
        this.event?.placeId &&
        !this.store.places.some((place) => place.id === this.event?.placeId)
      ) {
        options.push({ label: this.event.place || 'Место события', value: this.event.placeId })
      }
      if (this.event?.place && this.selectedPlaceId === 'legacy') {
        options.push({ label: this.event.place, value: 'legacy' })
      }
      return options
    },
    selectedPlace() {
      return this.store.places.find((place) => place.id === this.selectedPlaceId)
    },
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
    async createOrSaveEvent() {
      if (this.saving || this.imageLoading) return
      this.error = ''
      if (!this.form.title.trim()) {
        this.error = 'Укажите название события.'
        return
      }
      if (!this.trip || this.form.day < this.trip.start || this.form.endDay > this.trip.end) {
        this.error = 'Даты события должны быть в пределах поездки.'
        return
      }
      if (
        !this.form.day ||
        !this.form.endDay ||
        this.form.endDay < this.form.day ||
        (this.form.day === this.form.endDay && this.form.end <= this.form.start)
      ) {
        this.error = 'Окончание события должно быть позже начала.'
        return
      }

      let placeId: string | null = this.selectedPlaceId
      if (!placeId || placeId === 'legacy') placeId = null
      let placeLabel = this.selectedPlace?.name || this.form.place
      if (!this.selectedPlaceId) placeLabel = ''

      this.saving = true
      try {
        const event = await this.$travelStore.saveEvent(
          this.tripId,
          {
            title: this.form.title.trim(),
            startDate: this.form.day,
            startTime: this.form.start,
            endDate: this.form.endDay,
            endTime: this.form.end,
            placeId,
            placeLabelSnapshot: placeLabel || null,
            description: this.form.description,
            photo: this.form.image,
          },
          this.event?.id,
        )
        this.$utilsStore.notify(this.event ? 'Событие сохранено' : 'Событие добавлено', 'success')
        this.$emit('saved', event)
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось сохранить событие.'
      } finally {
        this.saving = false
      }
    },
    updateStart(value: string | number) {
      this.form.start = String(value)
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(this.form.start)) return
      const hour = (Number(this.form.start.slice(0, 2)) + 1) % 24
      this.form.end = `${String(hour).padStart(2, '0')}:${this.form.start.slice(3)}`
      this.form.endDay = this.form.day
      if (hour === 0) {
        const nextDay = new Date(`${this.form.day}T12:00:00`)
        nextDay.setDate(nextDay.getDate() + 1)
        this.form.endDay = nextDay.toLocaleDateString('sv-SE')
      }
    },
  },
  watch: {
    'form.day'(day: string, previous: string) {
      if (this.form.endDay === previous || this.form.endDay < day) this.form.endDay = day
    },
    open: {
      handler(open: boolean) {
        this.photoRequest += 1
        this.imageLoading = false
        this.imageError = ''
        if (open) {
          Object.assign(
            this.form,
            {
              title: '',
              day: this.day,
              endDay: this.event?.endDay || this.event?.day || this.day,
              start: '10:00',
              end: '11:00',
              place: '',
              description: '',
              image: '',
            },
            this.event || {},
          )
          this.selectedPlaceId = this.event?.placeId || ''
          if (!this.selectedPlaceId && this.event?.place) {
            const matches = this.store.places.filter((place) => place.name === this.event?.place)
            if (matches.length === 1) {
              this.selectedPlaceId = matches[0]!.id
            } else {
              this.selectedPlaceId = 'legacy'
            }
          }
          this.error = ''
        }
      },
      immediate: true,
    },
  },
})
</script>
