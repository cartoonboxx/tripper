<template>
  <Modal
    :open="open"
    :title="trip ? 'Редактировать поездку' : 'Новое путешествие'"
    @close="$emit('close')">
    <form
      @submit.prevent
      :class="sharedStyle.formStack">
      <Input
        v-model="form.name"
        label="Название поездки"
        placeholder="Например, выходные в Барселоне"
        required />
      <Input
        v-model="form.country"
        label="Страна или регион"
        placeholder="Куда отправляемся?" />
      <div :class="sharedStyle.formRow">
        <Input
          v-model="form.start"
          label="Начало поездки"
          type="date"
          required />
        <Input
          v-model="form.end"
          label="Конец поездки"
          type="date"
          :min="form.start"
          required />
      </div>
      <Select
        v-if="trip && !trip.archived"
        v-model="form.status"
        label="Статус поездки"
        :options="[
          { label: 'Предстоящая', value: 'upcoming' },
          { label: 'Активная', value: 'active' },
        ]" />
      <Input
        v-model="form.notes"
        type="textarea"
        label="Заметки о поездке" />
      <PhotoUpload
        disabled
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
          @click="$emit('close')">
          Отмена
        </Button>
        <Button
          type="submit"
          disabled>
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
import { Modal, Input, Button, Select } from '@/components/ui'
import PhotoUpload from '@/components/PhotoUpload/PhotoUpload.vue'
import { useTravelStore } from '@/stores/travel.ts'
import { componentProps } from './TripForm.props.ts'
import { markRawValue } from '@/utils/markRawValue.ts'

export default defineComponent({
  name: 'TripForm',
  components: { Modal, Input, Button, Select, PhotoUpload },
  props: componentProps,
  emits: ['close'],
  data() {
    return {
      sharedStyle,
      error: '',
      imageError: '',
      imageLoading: false,
      photoRequest: 0,
      form: {
        name: '',
        country: '',
        start: '',
        end: '',
        image: '',
        status: 'upcoming',
        notes: '',
      },
      PhCheck: markRawValue(PhCheck),
      PhPlus: markRawValue(PhPlus),
    }
  },
  computed: {
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
    router() {
      return this.$router
    },
  },
  beforeUnmount() {
    this.photoRequest += 1
  },
  methods: {},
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
              status: 'upcoming',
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
