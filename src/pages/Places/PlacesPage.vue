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
    <nav
      v-if="region"
      :class="style.path">
      <AppLink :to="{ query: {} }">Все регионы</AppLink>
      <PhCaretRight :size="14" />
      <template v-if="city">
        <AppLink :to="{ query: { region } }">{{ region }}</AppLink>
        <PhCaretRight :size="14" />
        <span>{{ city }}</span>
      </template>
      <span v-else>{{ region }}</span>
    </nav>
    <p
      v-if="loadingAreas"
      :class="sharedStyle.subtle">
      Определяем регионы…
    </p>
    <p
      v-if="areaError"
      :class="sharedStyle.errorText">
      {{ areaError }}
      <Button
        size="sm"
        variant="secondary"
        @click="loadAreas">
        Повторить
      </Button>
    </p>
    <div
      v-if="!loadingAreas && folders.length"
      :class="style.folders">
      <AppLink
        v-for="folder in folders"
        :key="folder.name"
        :to="{ query: folder.query }"
        :class="style.folder">
        <span :class="style.folderText">
          <span>{{ folder.name }}</span>
          <span
            v-if="folder.preview"
            :class="style.preview">
            {{ folder.preview }}
          </span>
        </span>
        <img
          v-if="folder.image"
          :src="folder.image"
          alt=""
          loading="lazy" />
        <PhCaretRight :size="16" />
      </AppLink>
    </div>
    <div
      v-if="!loadingAreas && visiblePlaces.length"
      :class="sharedStyle.tripGrid">
      <Card
        v-for="place in visiblePlaces"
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
          <p>
            {{ place.category }}
            <Badge v-if="visitedPlaceIds.has(place.id)">Посещено</Badge>
          </p>
          <div :class="style.placeAddress">
            <PhMapPin :size="16" />
            {{ place.address || 'Адрес не указан' }}
          </div>
        </div>
      </Card>
    </div>
    <EmptyState
      v-if="!loadingAreas && !folders.length && !visiblePlaces.length"
      :icon="PhBookmarkSimple"
      :title="hasFilters || region ? 'Места не найдены' : 'Сохраним что-нибудь интересное?'"
      :description="hasFilters ? 'Измените фильтры или поисковый запрос.' : emptyDescription">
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
          allow-paste
          :disabled="saving"
          v-model:image="form.image"
          @loading="imageLoading = $event"
          label="Фото"
          preview-alt="Выбранное фото места" />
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
        <Badge v-if="visitedPlaceIds.has(detail.id)">Посещено</Badge>
        <PlaceMap
          v-if="detail.coordinates || detail.address?.trim()"
          :place="detail" />
        <p
          v-else
          :class="style.placeAddress">
          <PhMapPin :size="17" />
          Адрес не указан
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
  PhCaretRight,
  PhBookmarkSimple,
  PhMagnifyingGlass,
  PhMapPin,
  PhPlus,
} from '@phosphor-icons/vue'
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { Button, Card, Badge, Modal, Input, Select, EmptyState, Drawer } from '@/components/ui'
import PlaceMap from '@/components/PlaceMap/PlaceMap.vue'
import PhotoUpload from '@/components/PhotoUpload/PhotoUpload.vue'
import { lookupAreas, geocodingErrorMessage, type PlaceArea } from './PlaceMapPicker/geocoding'
import { groupByRegion, pointKey } from './placeRegions'
import type { PlaceMapSelection } from './PlaceMapPicker/PlaceMapPicker.types'
import type { Place, PlaceCoordinates } from '@/types/trip.types'
import minuteClock from '@/mixins/minuteClock'
import tripContext from '@/mixins/tripContext'
import sharedStyle from '@/styles/shared.module.scss'
import style from './PlacesPage.module.scss'

export default defineComponent({
  name: 'PlacesPage',
  components: {
    PlaceMap,
    PlaceMapPicker: defineAsyncComponent(() => import('./PlaceMapPicker/PlaceMapPicker.vue')),
    PhCaretRight,
    SectionHeader,
    PhotoUpload,
    PhBookmarkSimple,
    PhMagnifyingGlass,
    PhMapPin,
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
  mixins: [tripContext, minuteClock],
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
      areas: new Map<string, PlaceArea>(),
      areaRequest: undefined as AbortController | undefined,
      loadingAreas: false,
      areaError: '',
      imageLoading: false,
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
    visitedPlaceIds() {
      if (this.tripId) return new Set<string>()
      return this.store.visitedPlaceIds(this.now)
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
    regionPoints() {
      const points = new Map<string, PlaceCoordinates>()
      if (this.tripId) return points
      for (const place of this.availablePlaces) {
        const key = pointKey(place)
        if (key && place.coordinates) points.set(key, place.coordinates)
      }
      return points
    },
    region() {
      return String(this.route.query?.region || '')
    },
    city() {
      if (!this.region) return ''
      return String(this.route.query?.city || '')
    },
    emptyDescription() {
      if (this.region) return 'Вернитесь в список регионов или добавьте новое место.'
      return 'Любимые кафе, необычные музеи и красивые виды — всё будет здесь.'
    },
    regions() {
      return groupByRegion(this.places, this.areas)
    },
    currentRegion() {
      return this.regions.find((group) => group.label === this.region)
    },
    folders() {
      if (this.tripId || this.city || this.areaError) return []
      if (!this.region) {
        return this.regions.map(({ label, sections }) => {
          const places = sections.flatMap((section) => section.places)
          const cities = sections
            .map((section) => section.title)
            .filter((title) => title && title !== label)
          const names = cities.length ? cities : places.map((place) => place.name)
          return {
            name: label,
            preview: names.slice(0, 3).join(' · '),
            image: places.find((place) => place.image)?.image,
            query: { region: label },
          }
        })
      }
      const cities = this.currentRegion?.sections || []
      return cities
        .filter((section) => section.title)
        .map(({ title, places }) => ({
          name: title,
          preview: places
            .slice(0, 3)
            .map((place) => place.name)
            .join(' · '),
          image: places.find((place) => place.image)?.image,
          query: { region: this.region, city: title },
        }))
    },
    visiblePlaces(): Place[] {
      if (this.tripId || this.areaError) return this.places
      return (
        this.currentRegion?.sections.find((section) => section.title === this.city)?.places || []
      )
    },
    places() {
      const search = this.search.trim().toLocaleLowerCase('ru')
      return this.availablePlaces
        .filter(
          (place) =>
            (!this.selectedCategory || place.category === this.selectedCategory) &&
            place.name.toLocaleLowerCase('ru').includes(search),
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
    },
  },
  watch: {
    regionPoints: { immediate: true, handler: 'loadAreas' },
  },
  beforeUnmount() {
    this.areaRequest?.abort()
  },
  methods: {
    async loadAreas() {
      this.areaRequest?.abort()
      this.areaError = ''
      const points = this.regionPoints
      for (const key of this.areas.keys()) {
        if (!points.has(key)) this.areas.delete(key)
      }
      const missing = Array.from(points).filter(([key]) => !this.areas.has(key))
      this.loadingAreas = missing.length > 0
      if (!missing.length) return
      const request = new AbortController()
      this.areaRequest = request
      try {
        for (let i = 0; i < missing.length; i += 100) {
          const batch = missing.slice(i, i + 100)
          const areas = await lookupAreas(
            batch.map(([, point]) => point),
            request.signal,
          )
          if (request.signal.aborted) return
          areas.forEach((area, index) => this.areas.set(batch[index]![0], area))
        }
      } catch (error) {
        if (!request.signal.aborted)
          this.areaError = geocodingErrorMessage(error, 'Не удалось определить регионы.')
      } finally {
        if (!request.signal.aborted) this.loadingAreas = false
      }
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
      this.imageLoading = false
      this.selectingPoint = false
      this.creating = false
    },
  },
})
</script>
