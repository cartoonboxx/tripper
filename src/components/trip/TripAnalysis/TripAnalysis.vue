<template>
  <div :class="style.root">
    <div :class="style.toolbar">
      <div :class="style.intro">
        <PhSparkle :size="20" />
        <span>
          Помощник по плану
          <small>Маршрут, темп и расходы</small>
        </span>
      </div>
      <div :class="style.actions">
        <Button
          v-if="!today"
          variant="secondary"
          size="sm"
          :disabled="running || !rows.length"
          @click="analyze('all')">
          Анализ всех дней
        </Button>
        <Button
          variant="secondary"
          size="sm"
          :disabled="running || !selectedRow"
          @click="analyze('day')">
          Анализ дня
        </Button>
        <Button
          size="sm"
          :disabled="running || !rows.length"
          @click="calculateBudget">
          <PhCalculator :size="17" />
          Рассчитать стоимость
        </Button>
      </div>
    </div>
    <p
      v-if="running"
      :class="style.status">
      Анализируем дни: {{ completedCount }} из {{ rows.length }} готовы. Это может занять минуту.
    </p>
    <p
      v-else-if="staleCount"
      :class="style.status">
      План изменился. При следующем анализе обновим только изменённые дни: {{ staleCount }}.
    </p>
    <p
      v-if="analysisStore.storageError"
      :class="style.warning">
      Не удалось сохранить отчёт на устройстве. После перезагрузки может понадобиться повторный
      анализ.
    </p>
    <p
      v-if="selectedRow?.current && selectedRow.saved"
      :class="style.dayBudget">
      Бюджет на день: ≈ {{ money(dayTotal(selectedRow.saved.result)) }}
      <span>на человека · оценка ИИ</span>
    </p>
    <section
      v-if="budgetOpen"
      :class="style.budget">
      <SectionHeader
        header="Стоимость плана"
        paragraph="Оценка на одного взрослого в рублях. Только события из плана; актуальные цены и курсы не проверяются."
        level="h3">
        <template #actions>
          <Button
            variant="ghost"
            size="sm"
            @click="budgetOpen = false">
            Скрыть отчёт
          </Button>
        </template>
      </SectionHeader>
      <div :class="style.budgetDays">
        <article
          v-for="row in rows"
          :key="row.input.date"
          :class="style.budgetDay">
          <div :class="style.dayHeading">
            <strong>День {{ row.number }} · {{ shortDate(row.input.date) }}</strong>
            <strong v-if="row.current && row.saved">
              ≈ {{ money(dayTotal(row.saved.result)) }}
            </strong>
            <span
              v-else
              :class="style.status">
              {{ rowStatus(row) }}
            </span>
          </div>
          <p
            v-if="row.error"
            :class="style.warning">
            {{ row.error }}
          </p>
          <p v-else-if="row.current && row.saved && row.input.events.length">
            {{ row.saved.result.summary }}
          </p>
          <p v-else-if="row.saved && !row.current">
            События изменились. Предыдущая оценка не включена в итог.
          </p>
        </article>
      </div>
      <div :class="style.total">
        <span>
          {{
            completedCount === rows.length
              ? 'Итого по плану'
              : `Промежуточный итог · ${completedCount} из ${rows.length} дней`
          }}
        </span>
        <strong>≈ {{ money(total) }}</strong>
      </div>
      <p
        v-if="hasErrors"
        :class="style.warning">
        Часть дней не удалось рассчитать. Нажмите «Рассчитать стоимость» ещё раз — готовые дни
        сохранятся.
      </p>
      <p :class="style.footnote">
        Сумма включает только рассчитанные дни. Проживание, питание и дорога учитываются, если
        добавлены отдельными событиями.
      </p>
      <Button
        variant="ghost"
        size="sm"
        @click="openReport('all')">
        Подробности и допущения по дням
      </Button>
    </section>
    <Drawer
      :open="reportOpen"
      :title="reportDate ? `Анализ дня · ${shortDate(reportDate)}` : 'Анализ плана'"
      @close="reportOpen = false">
      <p :class="style.footnote">
        Оценка ИИ на одного взрослого. Проверьте цены и часы работы перед поездкой. План обновляется
        только по вашему запросу.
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
        <template v-if="row.saved">
          <p
            v-if="!row.current"
            :class="style.warning">
            Ниже — предыдущий отчёт. Он не учитывает изменения плана.
          </p>
          <Badge :variant="row.saved.result.pace === 'busy' ? 'orange' : 'neutral'">
            {{ paceLabel(row.saved.result.pace) }}
          </Badge>
          <p>{{ row.saved.result.summary }}</p>
          <ul
            v-if="row.saved.result.recommendations.length"
            :class="style.notes">
            <li
              v-for="(recommendation, index) in row.saved.result.recommendations"
              :key="index">
              {{ recommendation }}
            </li>
          </ul>
          <div
            v-if="row.saved.result.costs.length"
            :class="style.costs">
            <div
              v-for="cost in row.saved.result.costs"
              :key="cost.eventId"
              :class="style.cost">
              <div>
                <strong>{{ eventTitle(row, cost.eventId) }}</strong>
                <small>{{ cost.note }}</small>
              </div>
              <span>≈ {{ money(cost.amount) }}</span>
            </div>
          </div>
          <div :class="style.total">
            <span>За день</span>
            <strong>≈ {{ money(dayTotal(row.saved.result)) }}</strong>
          </div>
          <ul
            v-if="row.saved.result.assumptions.length"
            :class="style.notes">
            <li
              v-for="(assumption, index) in row.saved.result.assumptions"
              :key="index">
              {{ assumption }}
            </li>
          </ul>
          <small :class="style.footnote">
            Сохранено {{ formatTimestamp(row.saved.analyzedAt) }}
          </small>
        </template>
      </article>
      <template #footer>
        <Button
          :disabled="running || !reportRows.length"
          @click="analyze(reportDate ? 'day' : 'all', reportDate)">
          {{ running ? 'Анализируем…' : 'Проверить изменения' }}
        </Button>
      </template>
    </Drawer>
  </div>
</template>
<script lang="ts">
import { defineComponent, type PropType } from 'vue'
import { PhCalculator, PhSparkle } from '@phosphor-icons/vue'
import { Badge, Button, Drawer } from '@/components/ui'
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import { useAnalysisStore } from '@/stores/analysis'
import { useTravelStore } from '@/stores/travel'
import type { Trip } from '@/types/trip.types'
import type { AnalysisDayRow, DayAnalysis } from '@/types/analysis.types'
import { analysisFingerprint, analysisKey, dayTotal } from '@/utils/dayAnalysis'
import { createAnalysisInput } from '@/utils/analysisInput'
import { money, shortDate } from '@/composables/format'
import style from './TripAnalysis.module.scss'

export default defineComponent({
  name: 'TripAnalysis',
  components: { Badge, Button, Drawer, SectionHeader, PhCalculator, PhSparkle },
  props: {
    trip: { type: Object as PropType<Trip>, required: true },
    days: { type: Array as PropType<string[]>, required: true },
    selectedDay: { type: String, required: true },
    today: { type: Boolean, default: false },
  },
  data() {
    return { style, running: false, budgetOpen: false, reportOpen: false, reportDate: '' }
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
          error:
            saved?.fingerprint === analysisFingerprint(input)
              ? ''
              : this.analysisStore.errors[key] || '',
        }
      })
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
      return this.rows.filter((row) => row.current).length
    },
    staleCount(): number {
      return this.rows.filter((row) => row.saved && !row.current).length
    },
    hasErrors(): boolean {
      return this.rows.some((row) => !!row.error && !row.current)
    },
    total(): number {
      return this.rows.reduce(
        (sum, row) => sum + (row.current && row.saved ? dayTotal(row.saved.result) : 0),
        0,
      )
    },
  },
  methods: {
    money,
    shortDate,
    dayTotal,
    openReport(scope: 'all' | 'day', date?: string) {
      this.reportDate = scope === 'day' ? date || this.selectedDay : ''
      this.reportOpen = true
    },
    async analyze(scope: 'all' | 'day', date?: string) {
      if (this.running) return
      const inputs = this.rows
        .filter((row) => scope === 'all' || row.input.date === (date || this.selectedDay))
        .map((row) => row.input)
      this.openReport(scope, date)
      this.running = true
      try {
        await this.analysisStore.analyzeDays(inputs)
      } finally {
        this.running = false
      }
    },
    async calculateBudget() {
      if (this.running) return
      this.budgetOpen = true
      this.running = true
      const inputs = this.rows.map((row) => row.input)
      try {
        await this.analysisStore.analyzeDays(inputs)
      } finally {
        this.running = false
      }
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
    paceLabel(pace: DayAnalysis['pace']) {
      return {
        relaxed: 'Спокойный день',
        balanced: 'Сбалансированный день',
        busy: 'Насыщенный день',
      }[pace]
    },
    formatTimestamp(value: string) {
      return new Date(value).toLocaleString('ru-RU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    },
  },
})
</script>
