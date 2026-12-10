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
          Зажмите карточку мышью и перетащите её на нужное место.
        </p>
      </div>
      <div
        v-if="events.length"
        :class="style.eventList">
        <TransitionGroup
          tag="div"
          :class="style.eventList"
          :move-class="style.eventMove">
          <div
            v-for="event in displayedEvents"
            :key="event.id"
            :class="[style.eventSlot, draggedEventId === event.id && style.isPlaceholder]"
            :style="draggedEventId === event.id ? { height: `${dragHeight}px` } : undefined">
            <article
              :class="[
                style.eventCard,
                canEdit && events.length > 1 && style.isMovable,
                draggedEventId === event.id && style.isDragging,
              ]"
              :style="draggedEventId === event.id ? draggedCardStyle : undefined">
              <div :class="style.eventTime">
                <strong>{{ event.start }}</strong>
                <span>{{ event.end }}</span>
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
                  variant="ghost"
                  icon-only
                  @click="edit(event)">
                  <PhPencilSimple :size="16" />
                </Button>
                <Button
                  variant="ghost"
                  icon-only
                  @click="deleting = event">
                  <PhTrash :size="16" />
                </Button>
              </div>
            </article>
          </div>
        </TransitionGroup>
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
      @close="creating = false" />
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
      @close="deleting = undefined">
      <p :class="sharedStyle.subtle">«{{ deleting?.title }}» будет удалено из плана поездки.</p>
      <div :class="sharedStyle.formActions">
        <Button
          variant="secondary"
          @click="deleting = undefined">
          Отмена
        </Button>
        <Button
          disabled
          variant="danger">
          Удалить
        </Button>
      </div>
    </Modal>
  </div>
</template>
<script lang="ts">
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import sharedStyle from '@/styles/shared.module.scss'
import style from './TripSchedule.module.scss'
import { defineComponent, markRaw, type CSSProperties } from 'vue'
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
      eventCards: markRaw(new Map<string, HTMLElement>()),
      heldEventId: '',
      draggedEventId: '',
      previewIds: [] as string[],
      dragWidth: 0,
      dragHeight: 0,
      dragOffsetX: 0,
      dragOffsetY: 0,
      pointerId: null as number | null,
      suppressClickUntil: 0,
      dragX: 0,
      dragY: 0,
      pressX: 0,
      pressY: 0,
      pressTimer: null as ReturnType<typeof setTimeout> | null,
      scrollFrame: null as number | null,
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
    displayedEvents(): PlanEvent[] {
      if (!this.draggedEventId) return this.events
      const byId = new Map(this.events.map((event) => [event.id, event]))
      return this.previewIds
        .map((id) => byId.get(id))
        .filter((event): event is PlanEvent => !!event)
    },
    draggedCardStyle(): CSSProperties | undefined {
      if (!this.draggedEventId) return undefined
      return {
        width: `${this.dragWidth}px`,
        height: `${this.dragHeight}px`,
        left: `${this.dragX - this.dragOffsetX}px`,
        top: `${this.dragY - this.dragOffsetY}px`,
      }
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
        .sort((a, b) => a.start.localeCompare(b.start))
    },
  },

  methods: {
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
    isToday: {
      handler(today: boolean) {
        if (today) {
          this.selectedDay = localToday()
        } else if (!this.days.includes(this.selectedDay)) {
          this.selectedDay = this.days[1] || this.days[0] || ''
        }
      },
      immediate: true,
    },
  },
})
</script>
