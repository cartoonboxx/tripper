<template>
  <Card
    interactive
    :class="style.tripCard">
    <AppLink
      :to="`/dashboard/trips/${trip.id}/today`"
      :class="style.tripCardImage">
      <img
        v-if="trip.image"
        :src="trip.image"
        :alt="trip.name" />
      <Badge :variant="trip.archived ? 'neutral' : 'green'">
        {{
          trip.archived ? 'В архиве' : trip.status === 'active' ? 'В путешествии' : 'Предстоящая'
        }}
      </Badge>
      <span :class="style.tripCardImageArrow">
        <PhArrowUpRight :size="19" />
      </span>
    </AppLink>
    <div :class="style.tripCardBody">
      <div :class="style.tripCardTitle">
        <div>
          <span :class="[sharedStyle.eyebrow, style.eyebrow]">{{ trip.country }}</span>
          <AppLink :to="`/dashboard/trips/${trip.id}/plan`">
            <h3>{{ trip.name }}</h3>
          </AppLink>
        </div>
        <FloatingPopup
          v-if="store.editable(trip.id)"
          v-model:open="menuOpen"
          placement="bottom-end"
          :class="style.cardMenu">
          <template #target>
            <Button
              variant="ghost"
              icon-only>
              <PhDotsThree :size="19" />
            </Button>
          </template>
          <template #default>
            <button
              type="button"
              @click="editTrip">
              Редактировать
            </button>
            <button
              :disabled="saving"
              @click="toggleArchive"
              type="button">
              {{ trip.archived ? 'Восстановить' : 'В архив' }}
            </button>
            <button
              type="button"
              :disabled="saving"
              @click="openDelete">
              Удалить поездку
            </button>
          </template>
        </FloatingPopup>
      </div>
      <p :class="style.tripCardDates">
        <PhCalendarDots :size="16" />
        {{ dateRange(trip.start, trip.end) }}
      </p>
      <div :class="style.tripCardBottom">
        <div :class="style.tripMembers">
          <div :class="style.avatarStack">
            <Avatar
              v-for="member in members.slice(0, 3)"
              :key="member.id"
              :name="member.name"
              :color="member.color"
              :class="style.memberAvatar"
              size="sm" />
            <span
              v-if="!members.length"
              :class="style.soloTraveler">
              <PhUser :size="16" />
            </span>
          </div>
          <span :class="style.memberLabel">{{ members.length || 1 }} участника</span>
        </div>
        <AppLink
          :to="`/dashboard/trips/${trip.id}/plan`"
          :class="style.cardOpenLink">
          Открыть
          <PhArrowRight :size="16" />
        </AppLink>
      </div>
    </div>
    <p
      v-if="error && !deleting"
      :class="sharedStyle.errorText">
      {{ error }}
    </p>
    <Modal
      :open="deleting"
      title="Удалить поездку?"
      @close="closeDelete">
      <p :class="sharedStyle.subtle">
        «{{ trip.name }}» и связанные события, расходы и чек-листы будут удалены без возможности
        восстановления. Сохранённые места останутся.
      </p>
      <p
        v-if="error"
        :class="sharedStyle.errorText">
        {{ error }}
      </p>
      <div :class="sharedStyle.formActions">
        <Button
          variant="secondary"
          :disabled="saving"
          @click="closeDelete">
          Отмена
        </Button>
        <Button
          variant="danger"
          :disabled="saving"
          @click="deleteTrip">
          {{ saving ? 'Удаляем…' : 'Удалить' }}
        </Button>
      </div>
    </Modal>
    <TripForm
      :open="editing"
      :trip="trip"
      @close="editing = false"
      @saved="editing = false" />
  </Card>
</template>
<script lang="ts">
import sharedStyle from '@/styles/shared.module.scss'
import style from './TripCard.module.scss'
import { defineComponent } from 'vue'
import {
  PhArrowRight,
  PhArrowUpRight,
  PhCalendarDots,
  PhDotsThree,
  PhUser,
} from '@phosphor-icons/vue'
import { Card, Badge, Avatar, Button, FloatingPopup, Modal } from '@/components/ui'
import { useTravelStore } from '@/stores/travel.ts'
import { dateRange } from '@/composables/format.ts'
import { componentProps } from './TripCard.props.ts'
import { markRawValue } from '@/utils/markRawValue.ts'
import TripForm from '../TripForm/TripForm.vue'

export default defineComponent({
  name: 'TripCard',
  components: {
    PhArrowRight,
    PhArrowUpRight,
    PhCalendarDots,
    PhDotsThree,
    PhUser,
    Card,
    Badge,
    Avatar,
    Button,
    FloatingPopup,
    Modal,
    TripForm,
  },
  props: componentProps,
  data() {
    return {
      sharedStyle,
      style,
      menuOpen: false,
      editing: false,
      deleting: false,
      saving: false,
      error: '',
      PhArrowRight: markRawValue(PhArrowRight),
      PhArrowUpRight: markRawValue(PhArrowUpRight),
      PhCalendarDots: markRawValue(PhCalendarDots),
      PhDotsThree: markRawValue(PhDotsThree),
      PhUser: markRawValue(PhUser),
    }
  },
  computed: {
    members() {
      return this.store.members(this.trip.id)
    },
    store(): ReturnType<typeof useTravelStore> {
      return useTravelStore()
    },
  },
  methods: {
    dateRange,
    async toggleArchive() {
      if (this.saving || !this.store.editable(this.trip.id)) return
      this.menuOpen = false
      this.error = ''
      this.saving = true
      const archived = !this.trip.archived
      try {
        await this.store.setTripArchived(this.trip.id, archived)
        this.$utilsStore.notify(archived ? 'Поездка в архиве' : 'Поездка восстановлена', 'success')
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось изменить архив поездки.'
      } finally {
        this.saving = false
      }
    },
    openDelete() {
      if (this.saving || !this.store.editable(this.trip.id)) return
      this.menuOpen = false
      this.error = ''
      this.deleting = true
    },
    closeDelete() {
      if (this.saving) return
      this.deleting = false
      this.error = ''
    },
    async deleteTrip() {
      if (this.saving || !this.store.editable(this.trip.id)) return
      this.error = ''
      this.saving = true
      try {
        await this.store.deleteTrip(this.trip.id)
        this.deleting = false
        this.$utilsStore.notify('Поездка удалена', 'success')
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось удалить поездку.'
      } finally {
        this.saving = false
      }
    },
    editTrip() {
      if (!this.store.editable(this.trip.id)) return
      this.menuOpen = false
      this.editing = true
    },
  },
})
</script>
