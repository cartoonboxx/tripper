<template>
  <div :class="[style.scheduleLayout, { [style.scheduleLayoutToday || '']: isToday }]">
    <aside
      v-if="!isToday"
      :class="style.dayList">
      <span :class="[sharedStyle.eyebrow, style.eyebrow]">ДНИ ПОЕЗДКИ</span>
      <Tab
        v-for="day in scheduleDays"
        :key="day.date"
        variant="vertical"
        :active="selectedDay === day.date"
        @click="selectedDay = day.date">
        <span>
          <strong>День {{ day.number }}</strong>
          <small>
            {{ day.label }}
          </small>
        </span>
        <span :class="style.dayEventCount">
          {{ day.eventCount || '—' }}
        </span>
      </Tab>
    </aside>
    <section :class="style.scheduleMain">
      <TodayWeather v-if="isToday" />
      <SectionHeader
        :header="isToday ? 'Сегодня' : `День ${days.indexOf(selectedDay) + 1}`"
        :paragraph="selectedDayLabel"
        :class="style.sectionHeader">
        <template #actions>
          <TripAnalysis
            v-if="trip"
            :key="trip.id"
            :trip="trip"
            :days="days"
            :selected-day="selectedDay"
            :today="isToday" />

          <Button
            v-if="canAddEvent"
            size="sm"
            @click="createEvent">
            <PhPlus :size="16" />
            Добавить событие
          </Button>
        </template>
      </SectionHeader>
      <div :class="style.underHeader">
        <p
          v-if="canEdit && events.length > 1"
          :class="style.reorderHint">
          Кнопки «Раньше» и «Позже» меняют события местами во временных слотах.
        </p>
      </div>
      <p
        v-if="error"
        :class="sharedStyle.errorText">
        {{ error }}
      </p>
      <div
        v-if="events.length"
        :class="style.eventList">
        <div :class="style.eventList">
          <div
            v-for="(event, index) in events"
            :key="event.id"
            :class="style.eventSlot">
            <article :class="style.eventCard">
              <div :class="style.eventTime">
                <strong>{{ event.start }}</strong>
                <span>{{ event.end }}</span>
                <small v-if="event.endDay && event.endDay !== event.day">
                  {{ shortDate(event.endDay) }}
                </small>
                <span :class="style.timeDot" />
              </div>
              <button
                @click="detail = event"
                :class="style.eventDetailsButton">
                <img
                  v-if="store.imageForEvent(event)"
                  :src="store.imageForEvent(event)"
                  :alt="event.title" />
                <div>
                  <Badge
                    v-if="store.placeForEvent(event)?.category"
                    variant="neutral">
                    {{ store.placeForEvent(event)?.category }}
                  </Badge>
                  <h3>{{ event.title }}</h3>
                  <p>
                    <PhMapPin :size="16" />
                    {{ event.place || 'Место не указано' }}
                  </p>
                </div>
              </button>
              <div
                v-if="canEdit"
                :class="style.eventActions">
                <Button
                  v-if="events.length > 1"
                  variant="ghost"
                  size="sm"
                  :disabled="reordering || index === 0"
                  @click="moveEvent(index, -1)">
                  Раньше
                </Button>
                <Button
                  v-if="events.length > 1"
                  variant="ghost"
                  size="sm"
                  :disabled="reordering || index === events.length - 1"
                  @click="moveEvent(index, 1)">
                  Позже
                </Button>
                <Button
                  variant="ghost"
                  :disabled="reordering"
                  @click="edit(event)">
                  <PhPencilSimple :size="16" />
                  Изменить
                </Button>
                <Button
                  variant="ghost"
                  :disabled="reordering"
                  @click="deleting = event">
                  <PhTrash :size="16" />
                  Удалить
                </Button>
              </div>
            </article>
          </div>
        </div>
        <div :class="style.scheduleEnd">
          <span />
          {{ events.length }} события · {{ shortDate(selectedDay) }}
          <span />
        </div>
      </div>
      <EmptyState
        v-else
        :icon="PhSun"
        :title="todayOutsideTrip ? 'Сегодня можно помечтать о поездке' : 'Этот день — чистый лист'"
        :description="
          todayOutsideTrip
            ? 'Сегодняшняя дата за пределами поездки. Все события доступны в плане.'
            : 'Добавьте интересное место, прогулку или время на отдых.'
        ">
        <Button
          v-if="canAddEvent"
          variant="secondary"
          @click="createEvent">
          <PhPlus :size="16" />
          Первое событие
        </Button>
        <AppLink
          v-else
          :to="`/dashboard/trips/${tripId}/plan`">
          <Button variant="secondary">Перейти к плану</Button>
        </AppLink>
      </EmptyState>
      <div
        v-if="events.length"
        :class="style.scheduleTip">
        <PhCoffee :size="17" />
        <span>Лучшие моменты часто случаются между пунктами плана.</span>
      </div>
      <div
        v-if="isToday"
        :class="style.todaySections">
        <ChecklistsComponent attached-only />
      </div>
    </section>
    <EventForm
      :open="creating"
      :trip-id="tripId"
      :day="selectedDay"
      :event="editing"
      @close="creating = false"
      @saved="eventSaved" />
    <Drawer
      :open="!!detail"
      :title="detail?.title || 'Событие'"
      @close="detail = undefined">
      <template v-if="detail">
        <img
          v-if="store.imageForEvent(detail)"
          :src="store.imageForEvent(detail)"
          :alt="detail.title"
          :class="sharedStyle.detailCover" />
        <Badge v-if="store.placeForEvent(detail)?.category">
          {{ store.placeForEvent(detail)?.category }}
        </Badge>
        <div :class="sharedStyle.detailMeta">
          <p>
            <PhCalendarDots :size="17" />
            {{ shortDate(detail.day) }}
          </p>
          <p>
            <PhClock :size="17" />
            {{ detail.start }} — {{ detail.end }}
            <span v-if="detail.endDay && detail.endDay !== detail.day">
              · {{ shortDate(detail.endDay) }}
            </span>
          </p>
          <p>
            <PhMapPin :size="17" />
            {{ detail.place || 'Место не указано' }}
          </p>
        </div>
        <PlaceMap
          v-if="detailPlace"
          :place="detailPlace" />

        <div :class="sharedStyle.detailsSection">
          <h3>Детали и заметки</h3>
          <p :class="sharedStyle.subtle">
            {{ detail.description || 'Дополнительных заметок пока нет.' }}
          </p>
        </div>
      </template>
      <template
        v-if="detail && canEdit"
        #footer>
        <Button
          variant="secondary"
          @click="edit(detail)">
          <PhPencilSimple :size="16" />
          Редактировать
        </Button>
        <Button
          variant="danger"
          @click="deleting = detail">
          <PhTrash :size="16" />
        </Button>
      </template>
    </Drawer>
    <Modal
      :open="!!deleting"
      title="Удалить событие?"
      @close="closeDelete">
      <p :class="sharedStyle.subtle">«{{ deleting?.title }}» будет удалено из плана поездки.</p>
      <p
        v-if="deleteError"
        :class="sharedStyle.errorText">
        {{ deleteError }}
      </p>
      <div :class="sharedStyle.formActions">
        <Button
          variant="secondary"
          :disabled="deletingEvent"
          @click="closeDelete">
          Отмена
        </Button>
        <Button
          :disabled="deletingEvent"
          variant="danger"
          @click="deleteEvent">
          {{ deletingEvent ? 'Удаляем…' : 'Удалить' }}
        </Button>
      </div>
    </Modal>
  </div>
</template>
<script lang="ts">
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import sharedStyle from '@/styles/shared.module.scss'
import style from './TripSchedule.module.scss'
import { defineComponent, markRaw } from 'vue'
import {
  PhCalendarDots,
  PhClock,
  PhCoffee,
  PhMapPin,
  PhPencilSimple,
  PhPlus,
  PhSun,
  PhTrash,
} from '@phosphor-icons/vue'
import { tripDays, shortDate, localToday } from '@/composables/format'
import { Button, Tab, EmptyState, Badge, Drawer, Modal } from '@/components/ui'
import EventForm from '@/components/trip/EventForm/EventForm.vue'
import PlaceMap from '@/components/PlaceMap/PlaceMap.vue'
import TodayWeather from '@/components/trip/TodayWeather/TodayWeather.vue'
import ChecklistsComponent from '@/pages/Checklists/ChecklistsPage.vue'
import type { PlanEvent } from '@/types/trip.types'
import tripContext from '@/mixins/tripContext'
import TripAnalysis from '@/components/trip/TripAnalysis/TripAnalysis.vue'

export default defineComponent({
  name: 'TripSchedule',
  components: {
    TripAnalysis,
    SectionHeader,
    TodayWeather,
    ChecklistsComponent,
    PhCalendarDots,
    PhClock,
    PhCoffee,
    PhMapPin,
    PhPencilSimple,
    PhPlus,
    PhTrash,
    Button,
    Tab,
    EmptyState,
    Badge,
    Drawer,
    Modal,
    EventForm,
    PlaceMap,
  },
  mixins: [tripContext],
  props: { today: { type: Boolean, default: false } },
  data() {
    return {
      sharedStyle,
      style,
      selectedDay: '',
      error: '',
      deleteError: '',
      deletingEvent: false,
      reordering: false,
      creating: false,
      editing: undefined as PlanEvent | undefined,
      detail: undefined as PlanEvent | undefined,
      deleting: undefined as PlanEvent | undefined,
      PhSun: markRaw(PhSun),
    }
  },
  computed: {
    detailPlace() {
      return this.detail ? this.store.placeForEvent(this.detail) : undefined
    },
    scheduleDays() {
      return this.days.map((day, index) => ({
        date: day,
        number: index + 1,
        label: this.formatDay(day, 'short', 'short'),
        eventCount: this.store.events.filter(
          (event) => event.tripId === this.tripId && event.day === day,
        ).length,
      }))
    },
    selectedDayLabel() {
      return this.formatDay(this.selectedDay, 'long', 'long')
    },
    canAddEvent() {
      return this.canEdit && this.days.includes(this.selectedDay)
    },
    todayOutsideTrip() {
      return this.isToday && !this.days.includes(this.selectedDay)
    },
    days() {
      return this.trip ? tripDays(this.trip.start, this.trip.end) : []
    },
    isToday() {
      return this.today
    },
    events() {
      return this.store.events
        .filter((e) => e.tripId === this.tripId && e.day === this.selectedDay)
        .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
    },
  },

  methods: {
    eventSaved(event: PlanEvent) {
      this.creating = false
      this.editing = undefined
      this.selectedDay = event.day
    },
    closeDelete() {
      if (this.deletingEvent) return
      this.deleting = undefined
      this.deleteError = ''
    },
    async deleteEvent() {
      if (!this.deleting || this.deletingEvent) return
      this.deletingEvent = true
      this.deleteError = ''
      const event = this.deleting

      try {
        await this.$travelStore.deleteEvent(this.tripId, event.id)
        if (this.detail?.id === event.id) this.detail = undefined
        this.deleting = undefined
        this.$utilsStore.notify('Событие удалено', 'success')
      } catch (error) {
        this.deleteError = error instanceof Error ? error.message : 'Не удалось удалить событие.'
      } finally {
        this.deletingEvent = false
      }
    },
    async moveEvent(index: number, direction: number) {
      if (this.reordering || !this.canEdit) return
      const ids = this.events.map((event) => event.id)
      const target = index + direction
      if (!ids[index] || !ids[target]) return
      const id = ids[index]!
      ids[index] = ids[target]!
      ids[target] = id

      this.reordering = true
      this.error = ''
      try {
        await this.$travelStore.reorderEvents(this.tripId, this.selectedDay, ids)
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось изменить порядок событий.'
      } finally {
        this.reordering = false
      }
    },
    createEvent() {
      this.editing = undefined
      this.creating = true
    },
    formatDay(day: string, weekday: 'short' | 'long', month: 'short' | 'long') {
      return new Date(day + 'T12:00:00').toLocaleDateString('ru-RU', {
        weekday,
        day: 'numeric',
        month,
      })
    },
    shortDate,
    edit(event: PlanEvent) {
      this.editing = event
      this.creating = true
      this.detail = undefined
    },
  },
  watch: {
    days: {
      handler() {
        if (!this.isToday && !this.days.includes(this.selectedDay)) {
          this.selectedDay = this.days[0] || ''
        }
      },
      immediate: true,
    },
    deleting() {
      this.deleteError = ''
    },
    isToday: {
      handler(today: boolean) {
        if (today) {
          this.selectedDay = localToday()
        } else if (!this.days.includes(this.selectedDay)) {
          this.selectedDay = this.days[0] || ''
        }
      },
      immediate: true,
    },
  },
})
</script>
