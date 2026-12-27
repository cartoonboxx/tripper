<template>
  <div>
    <SectionHeader
      :header="tripId ? 'Места, которые стоит увидеть' : 'Сохранённые места'"
      :level="tripId ? 'h2' : 'h1'"
      :paragraph="
        tripId
          ? 'Управляйте сохранёнными местами в общем разделе «Места».'
          : 'Сохраняйте интересные места, фото и заметки о них.'
      ">
      <template #actions>
        <Button
          v-if="canManagePlaces"
          :size="tripId ? 'sm' : 'md'"
          @click="open()">
          <PhPlus :size="16" />
          Добавить место
        </Button>
      </template>
    </SectionHeader>
    <div :class="style.filters">
      <Input
        v-model="search"
        label="Поиск мест"
        placeholder="Найти место…">
        <template #prefix><PhMagnifyingGlass :size="16" /></template>
      </Input>
      <Select
        v-model="selectedCategory"
        label="Категория места"
        :options="categoryFilters" />
    </div>
    <div
      v-if="places.length"
      :class="sharedStyle.tripGrid">
      <Card
        v-for="place in places"
        :key="place.id"
        interactive>
        <button
          @click="detail = place"
          :class="style.placeImage">
          <img
            v-if="place.image"
            :src="place.image"
            :alt="place.name" />
          <span :class="style.bookmarkMark"><PhBookmarkSimple :size="17" /></span>
        </button>
        <div :class="style.placeCardBody">
          <button
            @click="detail = place"
            :class="style.placeTitle">
            {{ place.name }}
          </button>
          <p>{{ place.category }}</p>
          <div :class="style.placeAddress">
            <PhMapPin :size="16" />
            {{ place.address || 'Адрес не указан' }}
          </div>
          <div
            v-if="canManagePlaces"
            :class="style.placeCardFooter">
            <Button
              variant="ghost"
              icon-only
              @click="open(place)">
              <PhPencilSimple :size="16" />
            </Button>
            <Button
              variant="ghost"
              icon-only
              @click="deleting = place">
              <PhTrash size="16" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
    <EmptyState
      v-else
      :icon="PhBookmarkSimple"
      :title="hasFilters ? 'Места не найдены' : 'Сохраним что-нибудь интересное?'"
      :description="
        hasFilters
          ? 'Попробуйте другую категорию или измените поисковый запрос.'
          : 'Любимые кафе, необычные музеи и красивые виды — всё будет здесь.'
      ">
      <Button
        v-if="hasFilters"
        variant="secondary"
        @click="resetFilters">
        Сбросить фильтры
      </Button>
      <Button
        v-else-if="canManagePlaces"
        @click="open()">
        Добавить место
      </Button>
    </EmptyState>
    <Modal
      :open="creating"
      :title="editing ? 'Редактировать место' : 'Новое место'"
      @close="closeForm">
      <form
        @submit.prevent="save"
        :class="sharedStyle.formStack">
        <Input
          v-model="form.name"
          :disabled="saving"
          :maxlength="160"
          label="Название"
          placeholder="Например, сады Боболи"
          required />
        <Select
          v-model="form.category"
          :disabled="saving"
          label="Категория"
          :options="placeCategories" />
        <p
          v-if="!placeCategories.length"
          :class="sharedStyle.subtle">
          Чтобы сохранить место, добавьте категорию мест в настройках.
        </p>
        <Input
          v-model="form.address"
          :disabled="saving"
          :maxlength="500"
          label="Адрес"
          placeholder="Улица, дом или ориентир">
          <template #suffix>
            <Button
              variant="ghost"
              size="sm"
              icon-only
              :disabled="saving"
              @click="selectingPoint = true">
              <PhMapPin :size="20" />
            </Button>
          </template>
        </Input>
        <Input
          v-model="form.description"
          :disabled="saving"
          type="textarea"
          label="Заметки"
          placeholder="Что стоит знать об этом месте?" />
        <p
          v-if="saveError"
          :class="sharedStyle.errorText">
          {{ saveError }}
        </p>
        <PhotoUpload
          :disabled="saving"
          @upload="uploadPhoto"
          @remove="removePhoto"
          label="Фото"
          preview-alt="Выбранное фото места"
          :image="form.image"
          :loading="imageLoading"
          :error="imageError" />
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            @click="closeForm">
            Отмена
          </Button>
          <Button
            type="submit"
            :disabled="saving || imageLoading || !placeCategories.length">
            Сохранить
          </Button>
        </div>
      </form>
    </Modal>
    <PlaceMapPicker
      v-if="creating && selectingPoint"
      :coordinates="form.coordinates"
      :address="form.address"
      @select="selectPoint"
      @close="selectingPoint = false" />
    <Drawer
      :open="!!detail"
      :title="detail?.name || 'Место'"
      @close="detail = undefined">
      <div
        v-if="detail"
        :class="style.placeDetails">
        <img
          v-if="detail.image"
          :src="detail.image"
          :alt="detail.name"
          :class="sharedStyle.detailCover" />
        <Badge>{{ detail.category }}</Badge>
        <p :class="style.placeAddress">
          <PhMapPin :size="17" />
          {{ detail.address || 'Адрес не указан' }}
        </p>
        <p
          v-if="detail.coordinates"
          :class="style.placeAddress">
          Точка: {{ detail.coordinates.latitude.toFixed(6) }},
          {{ detail.coordinates.longitude.toFixed(6) }}
        </p>
        <p :class="style.description">
          {{ detail.description || 'Добавьте заметку об этом месте.' }}
        </p>
      </div>
      <template
        v-if="detail && canManagePlaces"
        #footer>
        <Button
          variant="secondary"
          @click="open(detail)">
          Редактировать
        </Button>
        <Button
          variant="danger"
          @click="deleting = detail">
          Удалить место
        </Button>
      </template>
    </Drawer>
    <Modal
      :open="!!deleting"
      title="Удалить место?"
      @close="closeDelete">
      <p :class="sharedStyle.subtle">«{{ deleting?.name }}» будет удалено из сохранённых мест.</p>
      <p
        v-if="deleteError"
        :class="sharedStyle.errorText">
        {{ deleteError }}
      </p>
      <div :class="sharedStyle.formActions">
        <Button
          variant="secondary"
          @click="closeDelete">
          Отмена
        </Button>
        <Button
          :disabled="removing"
          @click="remove"
          variant="danger">
          Удалить
        </Button>
      </div>
    </Modal>
  </div>
</template>
<script lang="ts">
import { defineAsyncComponent, defineComponent, markRaw } from 'vue'
import {
  PhBookmarkSimple,
  PhMagnifyingGlass,
  PhMapPin,
  PhPencilSimple,
  PhPlus,
  PhTrash,
} from '@phosphor-icons/vue'
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { Button, Card, Badge, Modal, Input, Select, EmptyState, Drawer } from '@/components/ui'
import { uploadPhoto } from '@/api/media'
import PhotoUpload from '@/components/PhotoUpload/PhotoUpload.vue'
import type { PlaceMapSelection } from './PlaceMapPicker/PlaceMapPicker.types'
import type { Place, PlaceCoordinates } from '@/types/trip.types'
import tripContext from '@/mixins/tripContext'
import sharedStyle from '@/styles/shared.module.scss'
import style from './PlacesPage.module.scss'

export default defineComponent({
  name: 'PlacesPage',
  components: {
    PhTrash,
    PlaceMapPicker: defineAsyncComponent(() => import('./PlaceMapPicker/PlaceMapPicker.vue')),
    SectionHeader,
    PhotoUpload,
    PhBookmarkSimple,
    PhMagnifyingGlass,
    PhMapPin,
    PhPencilSimple,
    PhPlus,
    Button,
    Card,
    Badge,
    Modal,
    Input,
    Select,
    EmptyState,
    Drawer,
  },
  mixins: [tripContext],
  data() {
    return {
      style,
      sharedStyle,
      PhBookmarkSimple: markRaw(PhBookmarkSimple),
      saving: false,
      removing: false,
      saveError: '',
      deleteError: '',
      search: '',
      selectedCategory: '',
      imageError: '',
      imageLoading: false,
      photoRequest: 0,
      creating: false,
      selectingPoint: false,
      detail: undefined as Place | undefined,
      editing: undefined as Place | undefined,
      deleting: undefined as Place | undefined,
      form: {
        name: '',
        category: 'Достопримечательность',
        address: '',
        coordinates: undefined as PlaceCoordinates | undefined,
        description: '',
        image: '',
      },
    }
  },
  computed: {
    canManagePlaces() {
      return !this.tripId
    },
    placeCategories() {
      const options = this.store.categoryOptions('places')
      const category = this.editing?.category
      if (category && !options.some((option) => option.value === category))
        options.push({ label: category, value: category })
      return options
    },
    availablePlaces() {
      return this.tripId ? this.store.placesForTrip(this.tripId) : this.store.places
    },
    hasFilters() {
      return Boolean(this.search.trim() || this.selectedCategory)
    },
    categoryFilters() {
      const categories = new Set([
        ...this.store.categories.places,
        ...this.availablePlaces.map((place) => place.category),
      ])
      return [
        { label: 'Все категории', value: '' },
        ...Array.from(categories, (value) => ({ label: value, value })),
      ]
    },
    places() {
      const search = this.search.trim().toLocaleLowerCase('ru')
      return this.availablePlaces.filter(
        (place) =>
          (!this.selectedCategory || place.category === this.selectedCategory) &&
          place.name.toLocaleLowerCase('ru').includes(search),
      )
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

    selectPoint(point: PlaceMapSelection) {
      this.form.coordinates = { latitude: point.latitude, longitude: point.longitude }
      this.form.address = point.address ?? ''
      this.selectingPoint = false
    },
    async save() {
      if (this.saving || this.imageLoading || !this.canManagePlaces) return
      this.saveError = ''
      const category = this.store.categoryRecords.find(
        (item) => item.domain === 'places' && item.name === this.form.category,
      )
      let categoryId = category?.id
      if (this.editing?.category === this.form.category && this.editing.categoryId) {
        categoryId = this.editing.categoryId
      }
      if (!this.form.name.trim() || !categoryId) {
        this.saveError = 'Укажите название и выберите доступную категорию.'
        return
      }
      const coordinates = this.form.coordinates
      if (!coordinates) {
        this.saveError = 'Выберите место на карте.'
        return
      }
      this.saving = true
      try {
        await this.store.savePlace(
          {
            name: this.form.name.trim(),
            categoryId,
            address: this.form.address.trim(),
            latitude: String(coordinates.latitude),
            longitude: String(coordinates.longitude),
            description: this.form.description,
            photo: this.form.image,
          },
          this.editing?.id,
        )
        this.saving = false
        this.closeForm()
        this.$utilsStore.notify('Место сохранено', 'success')
      } catch (error) {
        this.saveError = error instanceof Error ? error.message : 'Не удалось сохранить место.'
      } finally {
        this.saving = false
      }
    },
    closeDelete() {
      if (this.removing) return
      this.deleting = undefined
      this.deleteError = ''
    },
    async remove() {
      if (!this.deleting || this.removing || !this.canManagePlaces) return
      this.removing = true
      this.deleteError = ''
      try {
        const id = this.deleting.id
        await this.store.deletePlace(id)
        if (this.detail?.id === id) this.detail = undefined
        this.deleting = undefined
        this.$utilsStore.notify('Место удалено', 'success')
      } catch (error) {
        this.deleteError = error instanceof Error ? error.message : 'Не удалось удалить место.'
      } finally {
        this.removing = false
      }
    },
    resetFilters() {
      this.search = ''
      this.selectedCategory = ''
    },
    open(place?: Place) {
      if (!this.canManagePlaces || this.saving) return
      this.closeForm()
      this.saveError = ''
      this.imageError = ''
      this.editing = place
      this.form = {
        name: place?.name || '',
        category: place?.category || this.store.categories.places[0] || '',
        address: place?.address || '',
        coordinates: place?.coordinates ? { ...place.coordinates } : undefined,
        description: place?.description || '',
        image: place?.image || '',
      }
      this.detail = undefined
      this.creating = true
    },

    closeForm() {
      if (this.saving) return
      this.photoRequest += 1
      this.imageLoading = false
      this.selectingPoint = false
      this.creating = false
    },
  },
})
</script>
