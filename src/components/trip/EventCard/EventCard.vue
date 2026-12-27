<template>
  <article
    :class="style.eventCard"
    @dragstart.prevent
    @click="$emit('open')">
    <span
      v-if="current"
      :class="style.currentLabel">
      Сейчас
    </span>
    <div :class="style.eventTime">
      <strong>{{ event.start }}</strong>
      <span>{{ event.end }}</span>
      <small v-if="endDate">
        {{ endDate }}
      </small>
    </div>
    <button
      type="button"
      :class="style.eventDetailsButton">
      <img
        v-if="image"
        :src="image"
        :alt="event.title" />
      <div>
        <Badge
          v-if="category"
          variant="neutral">
          {{ category }}
        </Badge>
        <h3>{{ event.title }}</h3>
        <p>
          <PhMapPin :size="16" />
          {{ event.place || 'Место не указано' }}
        </p>
        <p :class="style.mobileTime">
          <PhClock :size="16" />
          {{ event.start }} – {{ event.end }}{{ endDate ? ' · ' + endDate : '' }}
        </p>
      </div>
    </button>
    <div
      v-if="canEdit"
      :class="style.eventActions"
      @pointerdown.stop
      @click.stop>
      <Tooltip text="Изменить">
        <Button
          variant="ghost"
          :disabled="reordering"
          iconOnly
          @click="$emit('edit')">
          <PhPencilSimple :size="16" />
        </Button>
      </Tooltip>
      <Tooltip text="Удалить">
        <Button
          variant="ghost"
          :disabled="reordering"
          iconOnly
          @click="$emit('delete')">
          <PhTrash :size="16" />
        </Button>
      </Tooltip>
    </div>
  </article>
</template>
<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import { PhClock, PhMapPin, PhPencilSimple, PhTrash } from '@phosphor-icons/vue'
import { Badge, Button } from '@/components/ui'
import Tooltip from '@/components/ui/Tooltip/TooltipStyle.vue'
import { shortDate } from '@/composables/format'
import { useTravelStore } from '@/stores/travel'
import type { PlanEvent } from '@/types/trip.types'
import style from './EventCard.module.scss'

export default defineComponent({
  name: 'EventCard',
  components: { Badge, Button, Tooltip, PhClock, PhMapPin, PhPencilSimple, PhTrash },
  props: {
    event: { type: Object as PropType<PlanEvent>, required: true },
    current: Boolean,
    canEdit: Boolean,
    reordering: Boolean,
  },
  emits: ['open', 'edit', 'delete'],
  data() {
    return { style }
  },
  computed: {
    endDate() {
      if (!this.event.endDay || this.event.endDay === this.event.day) return ''
      return shortDate(this.event.endDay)
    },
    image() {
      return useTravelStore().imageForEvent(this.event)
    },
    category() {
      return useTravelStore().placeForEvent(this.event)?.category
    },
  },
})
</script>
