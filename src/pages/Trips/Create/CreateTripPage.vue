<template>
  <div>
    <SectionHeader
      header="Создать поездку"
      level="h1"
      paragraph="Новый маршрут, новые впечатления.">
      <template #actions>
        <Button @click="open = true">Открыть форму</Button>
      </template>
    </SectionHeader>
    <TripForm
      :open="open"
      @close="close"
      @saved="saved" />
  </div>
</template>
<script lang="ts">
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { defineComponent } from 'vue'
import type { Trip } from '@/types/trip.types'
import TripForm from '@/components/trip/TripForm/TripForm.vue'
import { Button } from '@/components/ui'

export default defineComponent({
  name: 'CreateTripPage',
  components: { SectionHeader, TripForm, Button },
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
      this.$router.push('/dashboard/trips')
    },
  },
})
</script>
