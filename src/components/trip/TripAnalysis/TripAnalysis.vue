<template>
  <Button
    variant="secondary"
    size="sm"
    :disabled="!rows.length"
    @click="openReport('day')">
    <PhCalculator :size="17" />
    {{
      selectedRow?.current && selectedRow.saved
        ? `≈ ${money(dayTotal(selectedRow.saved.result))}`
        : 'Стоимость'
    }}
  </Button>
  <Drawer
    :open="reportOpen"
    title="Стоимость плана"
    @close="reportOpen = false">
    <div :class="style.scope">
      <Tab
        :active="!!reportDate"
        @click="reportDate = selectedDay">
        Этот день
      </Tab>
      <Tab
        v-if="!today"
        :active="!reportDate"
        @click="reportDate = ''">
        Вся поездка
      </Tab>
    </div>
    <p :class="style.footnote">
      Примерная стоимость на человека в рублях. Покупки считаются целыми упаковками; количество
      можно уточнить в описании события.
    </p>
    <p
      v-if="running"
      :class="style.status">
      Рассчитываем стоимость. Это может занять минуту.
    </p>
    <p
      v-else-if="staleCount"
      :class="style.status">
      План изменился. Обновите расчёт, чтобы учесть изменения.
    </p>
    <article
      v-for="row in reportRows"
      :key="row.input.date"
      :class="style.reportDay">
      <SectionHeader
        :header="`День ${row.number} · ${shortDate(row.input.date)}`"
        level="h3" />
      <p
        v-if="row.error"
        :class="style.warning">
        {{ row.error }}
      </p>
      <p
        v-if="!row.current"
        :class="style.status">
        {{ rowStatus(row) }}
      </p>
      <template v-if="row.current && row.saved">
        <div
          v-if="row.saved.result.costs.length"
          :class="style.costs">
          <div
            v-for="cost in row.saved.result.costs"
            :key="cost.eventId"
            :class="style.cost">
            <div>
              <strong>{{ eventTitle(row, cost.eventId) }}</strong>
            </div>
            <span>≈ {{ money(cost.amount) }}</span>
          </div>
        </div>
        <div :class="style.total">
          <span>За день</span>
          <strong>≈ {{ money(dayTotal(row.saved.result)) }}</strong>
        </div>
        <small :class="style.footnote">Сохранено {{ formatTimestamp(row.saved.analyzedAt) }}</small>
      </template>
    </article>
    <div
      v-if="!reportDate"
      :class="style.total">
      <span>
        {{
          completedCount === reportRows.length
            ? 'Итого по плану'
            : `Промежуточный итог · ${completedCount} из ${reportRows.length} дней`
        }}
      </span>
      <strong>≈ {{ money(total) }}</strong>
    </div>
    <p
      v-if="saveError"
      :class="style.warning">
      {{ saveError }}
    </p>
    <p
      v-if="!reportDate && trip.role === 'organizer'"
      :class="style.footnote">
      В расходы переносятся примерные суммы на человека без категории. Бесплатные события
      пропускаются. Повторное сохранение добавит только новые события и сохранит ручные правки
      расходов.
    </p>
    <template #footer>
      <Button
        v-if="!reportDate && trip.role === 'organizer'"
        variant="secondary"
        :disabled="!canSaveExpenses"
        @click="saveExpenses">
        <PhWallet :size="17" />
        {{ savingExpenses ? 'Сохраняем…' : 'Сохранить расходы' }}
      </Button>
      <Button
        :disabled="
          running ||
          savingExpenses ||
          reportRows.some((row) => row.pending) ||
          !reportRows.length ||
          trip.role !== 'organizer'
        "
        @click="calculate">
        <PhCalculator :size="17" />
        {{
          running
            ? 'Рассчитываем…'
            : completedCount === reportRows.length
              ? 'Обновить расчёт'
              : 'Рассчитать стоимость'
        }}
      </Button>
    </template>
  </Drawer>
</template>
<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import { PhCalculator, PhWallet } from '@phosphor-icons/vue'
import { Button, Drawer, Tab } from '@/components/ui'
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { useAnalysisStore } from '@/stores/analysis'
import { useTravelStore } from '@/stores/travel'
import type { Trip } from '@/types/trip.types'
import type { AnalysisDayRow } from '@/types/analysis.types'
import { analysisFingerprint, analysisKey, dayTotal } from '@/utils/dayAnalysis'
import { createAnalysisInput } from '@/utils/analysisInput'
import { money, shortDate } from '@/composables/format'
import style from './TripAnalysis.module.scss'

export default defineComponent({
  name: 'TripAnalysis',
  components: { PhWallet, Button, Drawer, Tab, SectionHeader, PhCalculator },
  props: {
    trip: { type: Object as PropType<Trip>, required: true },
    days: { type: Array as PropType<string[]>, required: true },
    selectedDay: { type: String, required: true },
    today: { type: Boolean, default: false },
  },
  data() {
    return {
      style,
      running: false,
      savingExpenses: false,
      saveError: '',
      reportOpen: false,
      reportDate: '',
    }
  },
  computed: {
    analysisStore() {
      return useAnalysisStore()
    },
    travelStore() {
      return useTravelStore()
    },
    rows(): AnalysisDayRow[] {
      return this.days.map((date, index) => {
        const input = createAnalysisInput(
          this.trip,
          date,
          this.travelStore.events,
          this.travelStore.places,
        )
        const key = analysisKey(input)
        const saved = this.analysisStore.results[key]
        return {
          input,
          number: index + 1,
          saved,
          current: saved?.fingerprint === analysisFingerprint(input),
          pending: !!this.analysisStore.pending[key],
          error: this.analysisStore.errors[key] || '',
        }
      })
    },
    canSaveExpenses(): boolean {
      return (
        !this.reportDate &&
        this.trip.role === 'organizer' &&
        !this.running &&
        !this.savingExpenses &&
        !!this.reportRows.length &&
        this.reportRows.every((row) => row.current && !!row.saved && !row.pending) &&
        this.total > 0
      )
    },
    selectedRow(): AnalysisDayRow | undefined {
      return this.rows.find((row) => row.input.date === this.selectedDay)
    },
    reportRows(): AnalysisDayRow[] {
      return this.reportDate
        ? this.rows.filter((row) => row.input.date === this.reportDate)
        : this.rows
    },
    completedCount(): number {
      return this.reportRows.filter((row) => row.current).length
    },
    staleCount(): number {
      return this.rows.filter((row) => row.saved && !row.current).length
    },
    total(): number {
      return this.reportRows.reduce(
        (sum, row) => sum + (row.current && row.saved ? dayTotal(row.saved.result) : 0),
        0,
      )
    },
  },
  watch: {
    reportDate() {
      if (this.reportOpen) this.loadReport()
    },
  },
  methods: {
    async loadReport() {
      await Promise.all(this.reportRows.map((row) => this.analysisStore.loadDay(row.input)))
    },
    async calculate() {
      if (this.running || this.savingExpenses || this.trip.role !== 'organizer') return
      this.saveError = ''
      this.running = true
      const rows = [...this.reportRows]
      try {
        for (const row of rows) {
          await this.analysisStore.loadDay(row.input, true)
        }
      } finally {
        this.running = false
      }
    },
    money,
    shortDate,
    dayTotal,
    openReport(scope: 'all' | 'day', date?: string) {
      this.reportDate = scope === 'day' ? date || this.selectedDay : ''
      this.reportOpen = true
      this.loadReport()
    },

    rowStatus(row: AnalysisDayRow) {
      if (row.pending) return 'Анализируем…'
      if (row.error) return 'Не удалось рассчитать'
      if (row.saved && !row.current) return 'Нужен пересчёт'
      return this.running ? 'В очереди' : 'Ещё не рассчитан'
    },
    eventTitle(row: AnalysisDayRow, id: string) {
      return (
        row.input.events.find((event) => event.id === id)?.title || 'Событие из предыдущего плана'
      )
    },
    formatTimestamp(value: string) {
      return new Date(value).toLocaleString('ru-RU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    },
    async saveExpenses() {
      if (!this.canSaveExpenses) return
      this.savingExpenses = true
      this.saveError = ''
      try {
        const result = await this.travelStore.saveAnalysisExpenses(this.trip.id)
        if (result.created) {
          this.$utilsStore.notify(`Расходы сохранены: ${result.created}`, 'success')
        } else {
          this.$utilsStore.notify('Все расходы из анализа уже сохранены', 'success')
        }
      } catch (error) {
        this.saveError = error instanceof Error ? error.message : 'Не удалось сохранить расходы.'
      } finally {
        this.savingExpenses = false
      }
    },
  },
})
</script>
