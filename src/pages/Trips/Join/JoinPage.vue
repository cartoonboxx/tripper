<template>
  <div :class="style.joinPage">
    <Card
      v-if="trip"
      :class="style.joinCard">
      <img
        v-if="trip.image"
        :src="trip.image"
        :alt="trip.name" />
      <div>
        <span :class="[sharedStyle.eyebrow, style.eyebrow]">ВАС ПРИГЛАШАЮТ В ПУТЕШЕСТВИЕ</span>
        <h1>{{ trip.name }}</h1>
        <p :class="[sharedStyle.subtle, style.subtle]">{{ dateRange(trip.start, trip.end) }}</p>
        <Badge>Только просмотр</Badge>
        <p>Посмотрите маршрут, сохранённые места и планы поездки.</p>
        <Button @click="join">
          <PhUsers :size="16" />
          Открыть поездку
        </Button>
        <AppLink
          to="/"
          :class="[sharedStyle.textLink, style.textLink]">
          Вернуться на главную
        </AppLink>
      </div>
    </Card>
    <EmptyState
      v-else
      title="Приглашение недоступно"
      description="Поездка не найдена."
      :icon="PhLink">
      <Button to="/">На главную</Button>
    </EmptyState>
  </div>
</template>
<script lang="ts">
import sharedStyle from '@/styles/shared.module.scss'
import style from './JoinPage.module.scss'
import { defineComponent, markRaw } from 'vue'
import { PhLink, PhUsers } from '@phosphor-icons/vue'
import { useTravelStore } from '@/stores/travel'
import { Card, Button, Badge, EmptyState } from '@/components/ui'
import { dateRange } from '@/composables/format'

export default defineComponent({
  name: 'JoinPage',
  components: { PhUsers, Card, Button, Badge, EmptyState },
  data() {
    return {
      sharedStyle,
      style,
      PhLink: markRaw(PhLink),
    }
  },
  computed: {
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
    router() {
      return this.$router
    },
    route() {
      return this.$route
    },
    trip() {
      return this.store.trips.find((t) => t.id === this.route.params.tripId)
    },
  },
  methods: {
    dateRange,
    join() {
      if (!this.trip) return
      this.router.push(`/dashboard/trips/${this.trip.id}/plan`)
    },
  },
})
</script>
