<template>
  <div>
    <SectionHeader
      :header="tripId ? 'Расходы поездки' : 'Расходы'"
      :level="tripId ? 'h2' : 'h1'"
      :paragraph="!tripId ? 'Выберите поездку, чтобы посмотреть её расходы.' : ''">
      <template #actions>
        <Button
          v-if="canAddExpense"
          :size="tripId ? 'sm' : 'md'"
          @click="open">
          <PhPlus :size="16" />
          Добавить расход
        </Button>
      </template>
    </SectionHeader>
    <Select
      v-if="!tripId"
      v-model="expenseTripId"
      label="Поездка"
      :options="tripOptions"
      :class="style.tripSelector" />
    <div :class="style.expenseSummary">
      <Card :class="style.expenseStat">
        <span>Общие расходы</span>
        <strong>{{ summaryLoading ? '…' : summary ? money(total) : '—' }}</strong>
        <PhWallet :size="24" />
      </Card>
      <Card :class="[style.expenseStat, style.expenseStatLight]">
        <span>На человека</span>
        <strong>{{ summaryLoading ? '…' : summary ? money(total / members) : '—' }}</strong>
        <PhUsers :size="24" />
      </Card>
      <Select
        v-model="category"
        label="Категории"
        :options="categoryOptions" />
    </div>
    <p
      v-if="summaryError"
      :class="sharedStyle.errorText">
      {{ summaryError }}
      <Button
        variant="ghost"
        size="sm"
        @click="loadSummary">
        Повторить
      </Button>
    </p>
    <div v-if="expenses.length">
      <section :class="sharedStyle.panel">
        <SectionHeader
          header="Последние расходы"
          level="h3">
          <template #actions>
            <span :class="sharedStyle.smallLabel">{{ expenses.length }} записей</span>
          </template>
        </SectionHeader>
        <div
          v-for="expense in latestExpenses"
          :key="expense.id"
          :class="style.expenseRow">
          <span :class="style.expenseCategoryIcon">
            <component
              :is="expenseIcon(expense.category)"
              :size="17" />
          </span>
          <div>
            <strong>{{ expense.title }}</strong>
            <small>{{ expense.category }}</small>
          </div>
          <span :class="style.expenseAmount">{{ money(expense.amount) }}</span>
          <div
            v-if="store.editable(expense.tripId)"
            :class="style.expenseActions">
            <Tooltip text="Изменить">
              <Button
                variant="ghost"
                size="sm"
                @click="editExpense(expense)">
                <PhPencilSimple :size="16" />
              </Button>
            </Tooltip>
            <Tooltip text="Удалить">
              <Button
                variant="ghost"
                size="sm"
                @click="deleting = expense">
                <PhTrash :size="16" />
              </Button>
            </Tooltip>
          </div>
        </div>
      </section>
    </div>
    <EmptyState
      v-else
      :icon="PhWallet"
      title="Пока без расходов"
      description="Добавьте первые траты, чтобы видеть бюджет поездки." />
    <Modal
      :open="creating"
      :title="editing ? 'Изменить расход' : 'Добавить расход'"
      @close="close">
      <form
        @submit.prevent="addExpense"
        :class="sharedStyle.formStack">
        <Input
          v-model="form.title"
          label="Название"
          placeholder="Например, ужин в ресторане"
          maxlength="160"
          :disabled="saving"
          required />
        <Input
          v-model="form.amount"
          label="Сумма, ₽"
          type="number"
          min="0.01"
          max="999999999999.99"
          step="0.01"
          :disabled="saving"
          required />
        <Select
          v-model="form.category"
          label="Категория"
          :disabled="saving"
          :options="expenseCategories" />
        <p
          v-if="error"
          :class="sharedStyle.errorText">
          {{ error }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            @click="close"
            :disabled="saving">
            Отмена
          </Button>
          <Button
            :disabled="saving"
            type="submit">
            {{ editing ? 'Сохранить' : 'Добавить' }}
          </Button>
        </div>
      </form>
    </Modal>
    <Modal
      :open="!!deleting"
      title="Удалить расход?"
      @close="closeDelete">
      <p>«{{ deleting?.title }}» будет удалён из расходов поездки.</p>
      <p
        v-if="deleteError"
        :class="sharedStyle.errorText">
        {{ deleteError }}
      </p>
      <div :class="sharedStyle.formActions">
        <Button
          variant="secondary"
          :disabled="removing"
          @click="closeDelete">
          Отмена
        </Button>
        <Button
          variant="danger"
          :disabled="removing"
          @click="removeExpense">
          {{ removing ? 'Удаляем…' : 'Удалить' }}
        </Button>
      </div>
    </Modal>
  </div>
</template>
<script lang="ts">
import SectionHeader from '@/components/SectionHeader/SectionHeader.vue'
import sharedStyle from '@/styles/shared.module.scss'
import style from './ExpensesPage.module.scss'
import type { Expense } from '@/types/trip.types'
import type { ExpenseForm, ExpenseSummary } from '@/types/expense.types'
import { defineComponent, markRaw } from 'vue'
import {
  PhAirplaneTilt,
  PhCoffee,
  PhPlus,
  PhUsers,
  PhWallet,
  PhPencilSimple,
  PhTrash,
} from '@phosphor-icons/vue'
import { money } from '@/composables/format'
import { Button, Card, Modal, Input, Select, EmptyState } from '@/components/ui'
import tripContext from '@/mixins/tripContext'
import Tooltip from '@/components/ui/Tooltip/TooltipStyle.vue'

export default defineComponent({
  name: 'ExpensesPage',
  components: {
    Tooltip,
    SectionHeader,
    PhPlus,
    PhWallet,
    PhUsers,
    PhPencilSimple,
    PhTrash,
    Button,
    Card,
    Modal,
    Input,
    Select,
    EmptyState,
  },
  mixins: [tripContext],
  data() {
    return {
      sharedStyle,
      style,
      creating: false,
      saving: false,
      editing: null as Expense | null,
      deleting: null as Expense | null,
      removing: false,
      deleteError: '',
      summary: null as ExpenseSummary | null,
      summaryLoading: false,
      summaryError: '',
      summaryRequest: 0,
      error: '',
      category: 'all',
      form: { title: '', category: null, amount: '', tripId: '' } as ExpenseForm,
      PhWallet: markRaw(PhWallet),
      selectedTrip: '',
    }
  },
  computed: {
    expenseCategories() {
      const options = this.store.categoryRecords
        .filter((category) => category.domain === 'expenses')
        .map((category) => ({ label: category.name, value: category }))
      if (
        this.form.category &&
        !options.some((option) => option.value.id === this.form.category?.id)
      ) {
        options.push({ label: this.form.category.name, value: this.form.category })
      }
      return [{ label: 'Без категории', value: null }, ...options]
    },
    canAddExpense() {
      return this.store.editable(this.expenseTripId)
    },
    expenseTripId: {
      get(): string {
        if (this.tripId) return this.tripId
        return (
          this.store.trips.find((trip) => trip.id === this.selectedTrip)?.id ||
          this.store.trips[0]?.id ||
          ''
        )
      },
      set(value: string) {
        this.selectedTrip = value
        this.category = 'all'
      },
    },
    tripOptions() {
      return this.store.sortedTrips.map((trip) => ({ label: trip.name, value: trip.id }))
    },
    tripExpenses() {
      return this.store.expenses.filter((expense) => expense.tripId === this.expenseTripId)
    },
    categoryOptions() {
      const categories = new Set([
        ...this.store.categories.expenses,
        ...this.tripExpenses.map((expense) => expense.category),
      ])
      return [
        { label: 'Все категории', value: 'all' },
        ...Array.from(categories, (value) => ({ label: value, value })),
      ]
    },
    latestExpenses() {
      return [...this.expenses].reverse()
    },
    expenses() {
      return this.tripExpenses.filter(
        (expense) => this.category === 'all' || expense.category === this.category,
      )
    },
    total() {
      return Number(this.summary?.total || 0)
    },
    members() {
      return Math.max(this.store.members(this.expenseTripId).length, 1)
    },
  },
  watch: {
    expenseTripId: {
      handler() {
        this.category = 'all'
        this.creating = false
        this.editing = null
        this.deleting = null
        this.loadSummary()
      },
      immediate: true,
    },
    deleting() {
      this.deleteError = ''
    },
  },
  beforeUnmount() {
    this.summaryRequest += 1
  },
  methods: {
    async loadSummary() {
      const request = ++this.summaryRequest
      const tripId = this.expenseTripId
      const userId = this.store.userId
      this.summary = null
      this.summaryError = ''
      this.summaryLoading = Boolean(tripId)
      if (!tripId) return

      try {
        const summary = await this.$travelStore.getExpenseSummary(tripId)
        if (request === this.summaryRequest && userId === this.store.userId) this.summary = summary
      } catch (error) {
        if (request === this.summaryRequest) {
          this.summaryError = error instanceof Error ? error.message : 'Не удалось загрузить итоги.'
        }
      } finally {
        if (request === this.summaryRequest) this.summaryLoading = false
      }
    },
    editExpense(expense: Expense) {
      if (!this.store.editable(expense.tripId)) return
      this.editing = expense
      let category =
        this.store.categoryRecords.find((category) => category.id === expense.categoryId) || null
      if (!category && expense.categoryId) {
        category = { id: expense.categoryId, name: expense.category, domain: 'expenses' }
      }
      this.form = {
        title: expense.title,
        amount: String(expense.amount),
        category,
        tripId: expense.tripId,
      }
      this.error = ''
      this.creating = true
    },
    closeDelete() {
      if (!this.removing) this.deleting = null
    },
    async removeExpense() {
      if (!this.deleting || this.removing) return
      this.removing = true
      this.deleteError = ''
      const expense = this.deleting
      try {
        await this.$travelStore.deleteExpense(expense.tripId, expense.id)
        this.deleting = null
        this.$utilsStore.notify('Расход удалён', 'success')
        await this.loadSummary()
      } catch (error) {
        this.deleteError = error instanceof Error ? error.message : 'Не удалось удалить расход.'
      } finally {
        this.removing = false
      }
    },
    expenseIcon(category: string) {
      if (category === 'Питание') return PhCoffee
      if (category === 'Транспорт') return PhAirplaneTilt
      return PhWallet
    },

    money(value: number) {
      return money(value, 2)
    },
    open() {
      if (!this.canAddExpense) return
      this.editing = null
      this.form = {
        title: '',
        category:
          this.store.categoryRecords.find(
            (category) => category.domain === 'expenses' && category.name === 'Питание',
          ) ||
          this.store.categoryRecords.find((category) => category.domain === 'expenses') ||
          null,
        amount: '',
        tripId: this.expenseTripId,
      }
      this.error = ''
      this.creating = true
    },
    close() {
      if (!this.saving) this.creating = false
    },
    async addExpense() {
      if (this.saving || !this.canAddExpense) return
      this.error = ''
      const title = this.form.title.trim()
      const amount = String(this.form.amount).trim().replace(',', '.')

      if (!title) {
        this.error = 'Укажите название расхода.'
        return
      }
      if (!/^(?=.*[1-9])(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/.test(amount)) {
        this.error = 'Укажите положительную сумму, не более двух знаков после запятой.'
        return
      }

      this.saving = true
      try {
        const form = { ...this.form, title, amount }
        if (this.editing) {
          await this.$travelStore.updateExpense(form, this.form.tripId, this.editing.id)
        } else {
          await this.$travelStore.addExpense(form, this.form.tripId)
        }
        this.creating = false
        this.category = 'all'
        this.$utilsStore.notify(this.editing ? 'Расход сохранён' : 'Расход добавлен', 'success')
        this.editing = null
        await this.loadSummary()
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось добавить расход.'
      } finally {
        this.saving = false
      }
    },
  },
})
</script>
