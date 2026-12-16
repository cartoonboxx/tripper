<template>
  <div :class="style.joinPage">
    <p v-if="loading">Загружаем приглашение…</p>
    <Card
      v-else-if="trip"
      :class="style.joinCard">
      <div>
        <span :class="[sharedStyle.eyebrow, style.eyebrow]">ВАС ПРИГЛАШАЮТ В ПУТЕШЕСТВИЕ</span>
        <SectionHeader
          :header="trip.name"
          :paragraph="trip.country + ' · ' + dateRange(trip.startDate, trip.endDate)"
          level="h1" />
        <Badge>Только просмотр</Badge>
        <p>Вы сможете посмотреть маршрут, сохранённые места и планы поездки.</p>
        <p
          v-if="error"
          :class="[sharedStyle.errorText, style.subtle]">
          {{ error }}
        </p>
        <Button
          :disabled="joining"
          @click="join">
          <PhUsers :size="16" />
          {{ joining ? 'Открываем поездку…' : 'Присоединиться к поездке' }}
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
      :description="error"
      :icon="PhLink">
      <Button
        v-if="retry"
        @click="preview">
        Попробовать снова
      </Button>
      <Button
        v-else
        to="/">
        На главную
      </Button>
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
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { dateRange } from '@/composables/format'
import apiModule, { ApiError, type ApiResponse } from '@/api/apiModule'
import type { ApiInvitationPreview } from '@/types/travelApi.types'

export default defineComponent({
  name: 'JoinPage',
  components: { PhUsers, Card, Button, Badge, EmptyState, SectionHeader },
  data() {
    return {
      sharedStyle,
      style,
      PhLink: markRaw(PhLink),
      trip: null as ApiInvitationPreview['trip'] | null,
      loading: true,
      joining: false,
      retry: false,
      error: '',
    }
  },
  computed: {
    token() {
      return String(this.$route.params.token)
    },
  },
  watch: {
    token: { immediate: true, handler: 'preview' },
  },
  methods: {
    dateRange,
    showError(error: unknown) {
      if (error instanceof ApiError && [404, 410].includes(error.status)) {
        this.trip = null
        this.retry = false
        this.error =
          'Ссылка недействительна или лимит вступлений исчерпан. Попросите организатора прислать новую ссылку.'
        return
      }
      this.retry = true
      this.error = error instanceof Error ? error.message : 'Не удалось загрузить приглашение.'
    },
    async preview() {
      const token = this.token
      this.loading = true
      this.trip = null
      this.error = ''
      this.joining = false
      try {
        if (!/^[a-f0-9]{64}$/.test(token)) throw new ApiError('Приглашение недействительно', 404)
        const response = await apiModule.get<ApiResponse<ApiInvitationPreview>>(
          `invitations/${token}`,
          { notify: false },
        )
        if (this.token === token) this.trip = response.data.trip
      } catch (error) {
        if (this.token === token) this.showError(error)
      } finally {
        if (this.token === token) this.loading = false
      }
    },
    async join() {
      if (!this.trip || this.joining) return
      const token = this.token
      this.joining = true
      this.error = ''
      try {
        const tripId = await useTravelStore().acceptInvitation(token)
        if (this.token !== token) return
        await this.$router.replace({ name: 'trip-plan', params: { tripId } })
      } catch (error) {
        if (this.token !== token) return
        if (error instanceof ApiError && error.status === 401) {
          useTravelStore().clearData()
          await this.$router.push({ name: 'login', query: { redirect: this.$route.path } })
        } else {
          this.showError(error)
        }
      } finally {
        if (this.token === token) this.joining = false
      }
    },
  },
})
</script>
