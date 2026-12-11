<template>
  <div>
    <EmptyState
      v-if="!trip || !canEdit"
      title="Редактирование недоступно"
      description="Только организатор может изменять общую информацию о поездке.">
      <Button to="/dashboard/trips">К поездкам</Button>
    </EmptyState>
    <template v-else>
      <SectionHeader
        header="Редактирование поездки"
        level="h1"
        :paragraph="trip.name">
        <template #actions>
          <Button @click="open = true">Открыть форму</Button>
        </template>
      </SectionHeader>
      <TripForm
        :open="open"
        :trip="trip"
        @close="close"
        @saved="saved" />
    </template>
  </div>
</template>
<script lang="ts">
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { defineComponent } from 'vue'
import type { Trip } from '@/types/trip.types'
import TripForm from '@/components/trip/TripForm/TripForm.vue'
import { EmptyState, Button } from '@/components/ui'
import tripContext from '@/mixins/tripContext'

export default defineComponent({
  name: 'EditTripPage',
  components: { SectionHeader, TripForm, EmptyState, Button },
  mixins: [tripContext],
  data() {
    return { open: true }
  },
  methods: {
    saved(trip: Trip) {
      this.open = false
      this.$router.push(`/dashboard/trips/${trip.id}/plan`)
    },
    close() {
      this.open = false
      this.router.push(`/dashboard/trips/${this.trip?.id}/plan`)
    },
  },
})
</script>
