<template>
  <div>
    <SectionHeader
      :header="tripId ? 'Чек-листы поездки' : 'Личные чек-листы'"
      :level="tripId ? 'h2' : 'h1'"
      :paragraph="
        attachedOnly
          ? 'Отмечайте готовые пункты прикреплённых списков.'
          : 'Всё необходимое для лёгкого путешествия.'
      ">
      <template #actions>
        <Button
          v-if="canAttach"
          variant="secondary"
          size="sm"
          :disabled="busy"
          @click="openAttach">
          <PhLink :size="16" />
          Прикрепить чек-лист
        </Button>
        <Button
          v-if="!attachedOnly && canManage"
          :size="tripId ? 'sm' : 'md'"
          :disabled="busy"
          @click="openCreate">
          <PhPlus :size="16" />
          Создать чек-лист
        </Button>
        <Button
          v-if="attachedOnly && tripId"
          :to="`/dashboard/trips/${tripId}/checklists`"
          variant="secondary"
          size="sm">
          Управлять чек-листами
        </Button>
      </template>
    </SectionHeader>
    <p
      v-if="error"
      :class="sharedStyle.errorText">
      {{ error }}
    </p>
    <div
      v-if="lists.length"
      :class="style.checklistLayout">
      <aside :class="style.checklistSidebar">
        <Tab
          v-for="list in lists"
          :key="list.id"
          variant="vertical"
          :active="active?.id === list.id"
          :disabled="busy"
          @click="selected = list.id">
          <span :class="style.listTitle">{{ list.title }}</span>
          <small>{{ completedCount(list.items) }} / {{ list.items.length }}</small>
        </Tab>
        <Button
          v-if="!attachedOnly && canManage"
          variant="ghost"
          size="sm"
          :class="style.newList"
          :disabled="busy"
          @click="openCreate">
          <PhPlus :size="16" />
          Новый список
        </Button>
        <p>
          <PhLockKey :size="16" />
          Только для вас
        </p>
      </aside>
      <section
        v-if="active"
        :class="[sharedStyle.panel, style.checklistPanel]">
        <SectionHeader
          :header="active.title"
          level="h3"
          :paragraph="activeDescription">
          <template
            v-if="!attachedOnly && canManage"
            #actions>
            <div :class="style.headerButtons">
              <Button
                v-if="!tripId && availableTrips.length"
                :disabled="busy"
                variant="secondary"
                size="sm"
                @click="openAddToTrip">
                <PhLink :size="16" />
                В поездку
              </Button>
              <Button
                variant="ghost"
                icon-only
                :disabled="busy"
                @click="startEditTitleChecklist">
                <PhPencilSimple size="16" />
              </Button>
              <Button
                variant="ghost"
                icon-only
                :disabled="busy"
                @click="openDelete">
                <PhTrash :size="16" />
              </Button>
            </div>
          </template>
        </SectionHeader>
        <div :class="style.checklistProgress"><span :style="{ width: percent + '%' }" /></div>
        <p
          v-if="canReorder"
          :class="style.reorderHint">
          Зажмите пункт мышью или значок слева пальцем и перетащите на нужное место.
        </p>
        <TransitionGroup
          tag="div"
          :move-class="style.itemMove">
          <div
            v-for="item in displayedItems"
            :key="item.id"
            :class="[style.itemSlot, draggedItemId === item.id && style.isPlaceholder]"
            :style="draggedItemId === item.id ? { height: `${dragHeight}px` } : undefined">
            <div
              :class="[
                style.checklistItem,
                canReorder && style.isMovable,
                draggedItemId === item.id && style.isDragging,
              ]"
              :style="draggedItemId === item.id ? draggedCardStyle : undefined"
              :ref="(element) => setItemCard(item.id, element)"
              @pointerdown="holdItem($event, item.id)"
              @dragstart.prevent
              @click.capture="suppressDragClick">
              <button
                :disabled="busy"
                v-if="canReorder"
                type="button"
                :class="style.dragHandle"
                @keydown="moveItemByKeyboard($event, item.id)">
                <PhDotsSixVertical :size="18" />
                <span :class="style.handleLabel">Переместить {{ item.title }}</span>
              </button>
              <Checkbox
                :model-value="item.checked"
                :disabled="busy || !canManage || !!draggedItemId"
                @update:model-value="toggleItem(item, $event)"
                :label="item.title" />
              <Button
                v-if="!attachedOnly && canManage"
                variant="ghost"
                icon-only
                :disabled="busy"
                @click="startEdit(item)">
                <PhPencilSimple :size="16" />
              </Button>
              <Button
                :disabled="busy"
                @click="removeItem(item)"
                v-if="!attachedOnly && canManage"
                variant="ghost"
                icon-only>
                <PhX :size="16" />
              </Button>
            </div>
          </div>
        </TransitionGroup>
        <p
          v-if="!active.items.length"
          :class="[style.checklistsDetail1, sharedStyle.subtle]">
          {{
            attachedOnly
              ? 'В списке пока нет пунктов. Добавьте их в чек-листах поездки.'
              : 'Добавьте первый пункт — и ничего не забудется.'
          }}
        </p>
        <form
          v-if="!attachedOnly && canManage"
          @submit.prevent="addItem"
          :class="style.addItemForm">
          <Input
            :class="style.input"
            v-model="newItem"
            :disabled="busy"
            maxlength="160"
            placeholder="Введите название пункта"
            size="sm"
            required />
          <Button
            :disabled="busy || !newItem.trim()"
            type="submit"
            variant="ghost"
            icon-only>
            <PhPlus :size="18" />
          </Button>
        </form>
        <div :class="style.checklistBottom">
          <PhChecks :size="16" />
          <span>
            {{
              percent === 100 && active.items.length
                ? 'Всё готово. Можно отправляться!'
                : 'Отмечайте готовое — и собирайтесь без суеты.'
            }}
          </span>
          <strong>{{ percent }}%</strong>
        </div>
      </section>
    </div>
    <EmptyState
      v-else
      :icon="PhListChecks"
      :title="attachedOnly ? 'Нет прикреплённых чек-листов' : 'Ничего не забыть'"
      :description="
        attachedOnly
          ? 'Создайте список в чек-листах поездки или добавьте его из общих чек-листов.'
          : tripId
            ? 'Прикрепите существующий личный чек-лист или создайте новый список для поездки.'
            : 'Создайте свой первый чек-лист: вещи, документы или дела перед поездкой.'
      ">
      <AppLink
        v-if="attachedOnly"
        :to="`/dashboard/trips/${tripId}/checklists`">
        Перейти к чек-листам поездки
      </AppLink>
    </EmptyState>
    <Modal
      :open="attaching"
      title="Прикрепить чек-лист"
      @close="closeForms">
      <form
        v-if="checklistOptions.length"
        @submit.prevent="attachChecklist"
        :class="sharedStyle.formStack">
        <Select
          v-model="sourceChecklist"
          :disabled="busy"
          label="Личный чек-лист"
          :options="checklistOptions"
          required />
        <p :class="sharedStyle.subtle">
          Пунктов: {{ checklistSource?.items.length || 0 }}. В поездке появится независимая копия с
          неотмеченными пунктами. Исходный список останется в личных чек-листах.
        </p>
        <p
          v-if="formError"
          :class="sharedStyle.errorText">
          {{ formError }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            :disabled="busy"
            @click="closeForms">
            Отмена
          </Button>
          <Button
            type="submit"
            :disabled="busy">
            Прикрепить
          </Button>
        </div>
      </form>
      <EmptyState
        v-else
        :icon="PhListChecks"
        title="Нет личных чек-листов"
        description="Создайте новый список для этой поездки.">
        <Button
          :disabled="busy"
          @click="openCreate">
          Создать чек-лист
        </Button>
      </EmptyState>
    </Modal>
    <Modal
      :open="creating"
      title="Новый чек-лист"
      @close="closeForms">
      <form
        @submit.prevent="createChecklist"
        :class="sharedStyle.formStack">
        <Input
          v-model="title"
          :disabled="busy"
          maxlength="160"
          label="Название"
          placeholder="Например, вещи в дорогу"
          required />
        <p :class="sharedStyle.formHelp">
          {{
            tripId
              ? 'Чек-лист будет доступен только в выбранной поездке.'
              : 'Чек-лист сохранится в общем списке.'
          }}
        </p>
        <p
          v-if="formError"
          :class="sharedStyle.errorText">
          {{ formError }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            :disabled="busy"
            @click="closeForms">
            Отмена
          </Button>
          <Button
            type="submit"
            :disabled="busy">
            Создать
          </Button>
        </div>
      </form>
    </Modal>
    <Modal
      :open="addingToTrip"
      title="Добавить чек-лист в поездку"
      @close="closeForms">
      <form
        @submit.prevent="addToTrip"
        :class="sharedStyle.formStack">
        <p :class="sharedStyle.subtle">
          «{{ active?.title }}» будет скопирован в выбранную поездку с неотмеченными пунктами.
          Исходный список останется в общих чек-листах.
        </p>
        <Select
          v-model="targetTrip"
          :disabled="busy"
          label="Поездка"
          :options="availableTrips"
          required />
        <p
          v-if="formError"
          :class="sharedStyle.errorText">
          {{ formError }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            :disabled="busy"
            @click="closeForms">
            Отмена
          </Button>
          <Button
            type="submit"
            :disabled="busy">
            Добавить
          </Button>
        </div>
      </form>
    </Modal>
    <Modal
      :open="!!editingChecklistId"
      title="Изменить название чек-листа"
      @close="closeForms">
      <form
        @submit.prevent="renameChecklist"
        :class="sharedStyle.formStack">
        <Input
          v-model="editChecklistTitle"
          :disabled="busy"
          maxlength="160"
          label="Название"
          required />
        <p
          v-if="formError"
          :class="sharedStyle.errorText">
          {{ formError }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            :disabled="busy"
            @click="closeForms">
            Отмена
          </Button>
          <Button
            type="submit"
            :disabled="busy">
            Сохранить
          </Button>
        </div>
      </form>
    </Modal>
    <Modal
      :open="!!editingItem"
      title="Изменить пункт"
      @close="closeForms">
      <form
        @submit.prevent="editItem"
        :class="sharedStyle.formStack">
        <Input
          v-model="editTitle"
          :disabled="busy"
          maxlength="160"
          label="Название пункта"
          required />
        <p
          v-if="formError"
          :class="sharedStyle.errorText">
          {{ formError }}
        </p>
        <div :class="sharedStyle.formActions">
          <Button
            variant="secondary"
            :disabled="busy"
            @click="closeForms">
            Отмена
          </Button>
          <Button
            type="submit"
            :disabled="busy">
            Сохранить
          </Button>
        </div>
      </form>
    </Modal>
    <Modal
      :open="deleting"
      title="Удалить чек-лист?"
      @close="closeForms">
      <p :class="sharedStyle.subtle">
        Список «{{ active?.title }}» будет удалён вместе со всеми пунктами.
      </p>
      <p
        v-if="formError"
        :class="sharedStyle.errorText">
        {{ formError }}
      </p>
      <div :class="sharedStyle.formActions">
        <Button
          variant="secondary"
          :disabled="busy"
          @click="closeForms">
          Отмена
        </Button>
        <Button
          :disabled="busy"
          @click="removeChecklist"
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
import style from './ChecklistsPage.module.scss'
import { defineComponent, markRaw, type CSSProperties } from 'vue'
import {
  PhChecks,
  PhDotsSixVertical,
  PhListChecks,
  PhLink,
  PhLockKey,
  PhPencilSimple,
  PhPlus,
  PhTrash,
  PhX,
} from '@phosphor-icons/vue'
import { Button, Tab, Checkbox, Input, Modal, Select, EmptyState } from '@/components/ui'
import type { ChecklistItem } from '@/types/trip.types'
import tripContext from '@/mixins/tripContext'

export default defineComponent({
  name: 'ChecklistsPage',
  components: {
    SectionHeader,
    PhChecks,
    PhDotsSixVertical,
    PhLink,
    PhLockKey,
    PhPencilSimple,
    PhPlus,
    PhTrash,
    PhX,
    Button,
    Tab,
    Checkbox,
    Input,
    Modal,
    Select,
    EmptyState,
  },
  mixins: [tripContext],
  props: { attachedOnly: Boolean },
  data() {
    return {
      sharedStyle,
      style,
      selected: '',
      saving: false,
      reordering: false,
      error: '',
      formError: '',
      heldCard: null as HTMLElement | null,
      itemCards: markRaw(new Map<string, HTMLElement>()),
      heldItemId: '',
      draggedItemId: '',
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
      attaching: false,
      sourceChecklist: '',
      title: '',
      addingToTrip: false,
      targetTrip: '',
      newItem: '',
      editingChecklistId: '',
      editChecklistTitle: '',
      editingItem: undefined as ChecklistItem | undefined,
      editTitle: '',
      deleting: false,
      PhListChecks: markRaw(PhListChecks),
    }
  },
  computed: {
    busy(): boolean {
      return this.saving || this.reordering
    },
    canReorder(): boolean {
      return this.canManage && !this.attachedOnly && (this.active?.items.length || 0) > 1
    },
    itemIds(): string[] {
      return this.active?.items.map((item) => item.id) || []
    },
    displayedItems(): ChecklistItem[] {
      const items = this.active?.items || []
      if (!this.previewIds.length) return items
      const byId = new Map(items.map((item) => [item.id, item]))
      return this.previewIds
        .map((id) => byId.get(id))
        .filter((item): item is ChecklistItem => !!item)
    },
    draggedCardStyle(): CSSProperties | undefined {
      if (!this.draggedItemId) return undefined
      return {
        width: `${this.dragWidth}px`,
        height: `${this.dragHeight}px`,
        left: `${this.dragX - this.dragOffsetX}px`,
        top: `${this.dragY - this.dragOffsetY}px`,
      }
    },
    canAttach() {
      return Boolean(this.tripId && this.canManage && !this.attachedOnly && !this.trip?.archived)
    },
    checklistOptions() {
      return this.store.checklists
        .filter((list) => !list.tripId)
        .map((list) => ({ label: list.title, value: list.id }))
    },
    checklistSource() {
      return this.store.checklists.find((list) => list.id === this.sourceChecklist && !list.tripId)
    },
    tripOptions() {
      const trips = this.store.sortedTrips
        .filter((trip) => !trip.archived && trip.role === 'organizer')
        .map((trip) => ({ label: trip.name, value: trip.id }))
      return [{ label: 'Оставить в общих чек-листах', value: '' }, ...trips]
    },
    availableTrips() {
      return this.tripOptions.filter((option) => option.value)
    },
    canManage() {
      return !this.tripId || this.canEdit
    },
    activeDescription() {
      if (!this.active) return ''
      const progress = `${this.done} из ${this.active.items.length} готово`
      if (!this.active.tripId) return progress
      const trip = this.store.trips.find((trip) => trip.id === this.active?.tripId)
      return `${progress} · ${trip?.name || ''}`
    },
    lists() {
      return this.store.checklists.filter((list) =>
        this.tripId ? list.tripId === this.tripId : !list.tripId && !this.attachedOnly,
      )
    },
    active() {
      return this.lists.find((c) => c.id === this.selected) || this.lists[0]
    },
    done() {
      return this.completedCount(this.active?.items || [])
    },
    percent() {
      return Math.round((this.done / (this.active?.items.length || 1)) * 100)
    },
  },

  beforeUnmount() {
    this.cancelDrag()
  },
  watch: {
    'active.id'() {
      this.cancelDrag()
      this.newItem = ''
      this.error = ''
    },
    itemIds() {
      if (this.heldItemId) this.cancelDrag()
    },
    tripId() {
      this.cancelDrag()
      this.creating = false
      this.attaching = false
      this.addingToTrip = false
      this.editingChecklistId = ''
      this.editingItem = undefined
      this.deleting = false
      this.formError = ''
      this.error = ''
      this.selected = ''
    },
  },
  methods: {
    closeForms() {
      if (this.busy) return
      this.creating = false
      this.attaching = false
      this.addingToTrip = false
      this.editingChecklistId = ''
      this.editingItem = undefined
      this.deleting = false
      this.formError = ''
    },
    openDelete() {
      if (!this.active || !this.canManage || this.busy) return
      this.formError = ''
      this.deleting = true
    },
    openAddToTrip() {
      if (!this.active || this.tripId || !this.availableTrips.length || this.busy) return
      this.targetTrip = this.availableTrips[0]!.value
      this.formError = ''
      this.addingToTrip = true
    },
    async createChecklist() {
      if (!this.canManage || this.busy || !this.title.trim()) return
      this.saving = true
      this.formError = ''
      try {
        const list = await this.store.saveChecklist(this.title, this.tripId || null)
        this.selected = list.id
        this.creating = false
        this.$utilsStore.notify('Чек-лист создан', 'success')
      } catch (error) {
        this.formError = error instanceof Error ? error.message : 'Не удалось создать чек-лист.'
      } finally {
        this.saving = false
      }
    },
    async renameChecklist() {
      if (
        !this.canManage ||
        this.busy ||
        !this.editingChecklistId ||
        !this.editChecklistTitle.trim()
      )
        return
      this.saving = true
      this.formError = ''
      try {
        await this.store.saveChecklist(this.editChecklistTitle, null, this.editingChecklistId)
        this.editingChecklistId = ''
      } catch (error) {
        this.formError =
          error instanceof Error ? error.message : 'Не удалось переименовать чек-лист.'
      } finally {
        this.saving = false
      }
    },
    async removeChecklist() {
      if (!this.active || !this.canManage || this.busy) return
      this.saving = true
      this.formError = ''
      try {
        await this.store.deleteChecklist(this.active.id)
        this.deleting = false
        this.selected = ''
        this.$utilsStore.notify('Чек-лист удалён', 'success')
      } catch (error) {
        this.formError = error instanceof Error ? error.message : 'Не удалось удалить чек-лист.'
      } finally {
        this.saving = false
      }
    },
    async attachChecklist() {
      if (!this.canAttach || !this.checklistSource || this.busy) return
      this.saving = true
      this.formError = ''
      try {
        const list = await this.store.copyChecklist(this.checklistSource.id, this.tripId)
        this.selected = list.id
        this.attaching = false
        this.$utilsStore.notify('Чек-лист добавлен в поездку', 'success')
      } catch (error) {
        this.formError = error instanceof Error ? error.message : 'Не удалось прикрепить чек-лист.'
      } finally {
        this.saving = false
      }
    },
    async addToTrip() {
      if (
        !this.active ||
        this.active.tripId ||
        this.busy ||
        !this.availableTrips.some((trip) => trip.value === this.targetTrip)
      )
        return
      this.saving = true
      this.formError = ''
      try {
        await this.store.copyChecklist(this.active.id, this.targetTrip)
        this.addingToTrip = false
        this.$utilsStore.notify('Копия чек-листа добавлена в поездку', 'success')
      } catch (error) {
        this.formError = error instanceof Error ? error.message : 'Не удалось скопировать чек-лист.'
      } finally {
        this.saving = false
      }
    },
    async addItem() {
      if (!this.active || !this.canManage || this.attachedOnly || this.busy || !this.newItem.trim())
        return
      this.saving = true
      this.error = ''
      try {
        await this.store.addChecklistItem(this.active.id, this.newItem)
        this.newItem = ''
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось добавить пункт.'
      } finally {
        this.saving = false
      }
    },
    async editItem() {
      if (
        !this.active ||
        !this.editingItem ||
        !this.canManage ||
        this.busy ||
        !this.editTitle.trim()
      )
        return
      this.saving = true
      this.formError = ''
      try {
        await this.store.updateChecklistItem(this.active.id, this.editingItem.id, {
          title: this.editTitle.trim(),
        })
        this.editingItem = undefined
      } catch (error) {
        this.formError = error instanceof Error ? error.message : 'Не удалось изменить пункт.'
      } finally {
        this.saving = false
      }
    },
    async toggleItem(item: ChecklistItem, checked: boolean) {
      if (!this.active || !this.canManage || this.busy || this.draggedItemId) return
      this.saving = true
      this.error = ''
      const previous = item.checked
      item.checked = checked
      try {
        await this.store.updateChecklistItem(this.active.id, item.id, { checked })
      } catch (error) {
        item.checked = previous
        this.error = error instanceof Error ? error.message : 'Не удалось сохранить отметку.'
      } finally {
        this.saving = false
      }
    },
    async removeItem(item: ChecklistItem) {
      if (!this.active || !this.canManage || this.attachedOnly || this.busy) return
      this.saving = true
      this.error = ''
      try {
        await this.store.deleteChecklistItem(this.active.id, item.id)
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Не удалось удалить пункт.'
      } finally {
        this.saving = false
      }
    },
    setItemCard(id: string, element: unknown) {
      if (element instanceof HTMLElement) this.itemCards.set(id, element)
      else this.itemCards.delete(id)
    },
    holdItem(event: PointerEvent, id: string) {
      if (!this.canReorder || this.busy || event.button !== 0 || !event.isPrimary) return
      const target = event.target as HTMLElement
      const handle = target.closest(`.${style.dragHandle}`)
      if (event.pointerType !== 'mouse' && !handle) return
      if (!handle && target.closest('button, input')) return
      this.cancelDrag()
      this.heldItemId = id
      this.heldCard = markRaw(event.currentTarget as HTMLElement)
      this.pointerId = event.pointerId
      this.pressX = this.dragX = event.clientX
      this.pressY = this.dragY = event.clientY
      window.addEventListener('pointermove', this.moveDrag, { passive: false })
      window.addEventListener('pointerup', this.finishDrag)
      window.addEventListener('pointercancel', this.cancelDrag)
      window.addEventListener('keydown', this.dragKeydown)
      window.addEventListener('blur', this.cancelDrag)
      if (handle && event.pointerType === 'mouse') this.startDrag()
      else this.pressTimer = setTimeout(this.startDrag, 250)
    },
    startDrag() {
      if (!this.heldCard || !this.heldItemId || this.busy) return
      const rect = this.heldCard.getBoundingClientRect()
      this.dragWidth = rect.width
      this.dragHeight = rect.height
      this.dragOffsetX = this.pressX - rect.left
      this.dragOffsetY = this.pressY - rect.top
      this.previewIds = [...this.itemIds]
      this.draggedItemId = this.heldItemId
      this.suppressClickUntil = Date.now() + 500
      window.getSelection()?.removeAllRanges()
      this.scrollFrame = requestAnimationFrame(this.scrollDrag)
    },
    moveDrag(event: PointerEvent) {
      if (event.pointerId !== this.pointerId) return
      if (!this.draggedItemId) {
        if (Math.hypot(event.clientX - this.pressX, event.clientY - this.pressY) > 8)
          this.cancelDrag()
        return
      }
      event.preventDefault()
      this.dragX = event.clientX
      this.dragY = event.clientY
      this.updateDragOrder()
    },
    updateDragOrder() {
      const slots = (this.$el as HTMLElement).querySelectorAll(`.${style.itemSlot}`)
      let target = 0
      for (let index = 0; index < slots.length; index++) {
        if (this.previewIds[index] === this.draggedItemId) continue
        const rect = slots[index]!.getBoundingClientRect()
        if (this.dragY > rect.top + rect.height / 2) target++
      }
      const ids = this.previewIds.filter((id) => id !== this.draggedItemId)
      ids.splice(target, 0, this.draggedItemId)
      this.previewIds = ids
    },
    scrollDrag() {
      if (!this.draggedItemId) return
      if (this.dragY < 90) window.scrollBy(0, -12)
      else if (this.dragY > window.innerHeight - 90) window.scrollBy(0, 12)
      this.updateDragOrder()
      this.scrollFrame = requestAnimationFrame(this.scrollDrag)
    },
    suppressDragClick(event: MouseEvent) {
      if (Date.now() < this.suppressClickUntil) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
    dragKeydown(event: KeyboardEvent) {
      if (event.key === 'Escape') this.cancelDrag()
    },
    cancelDrag() {
      if (this.pressTimer) clearTimeout(this.pressTimer)
      if (this.scrollFrame !== null) cancelAnimationFrame(this.scrollFrame)
      if (this.draggedItemId) this.suppressClickUntil = Date.now() + 500
      this.pressTimer = null
      this.scrollFrame = null
      this.heldItemId = ''
      this.draggedItemId = ''
      this.heldCard = null
      this.pointerId = null
      this.previewIds = []
      window.removeEventListener('pointermove', this.moveDrag)
      window.removeEventListener('pointerup', this.finishDrag)
      window.removeEventListener('pointercancel', this.cancelDrag)
      window.removeEventListener('keydown', this.dragKeydown)
      window.removeEventListener('blur', this.cancelDrag)
    },
    async finishDrag(event: PointerEvent) {
      if (event.pointerId !== this.pointerId) return
      const ids = [...this.previewIds]
      const changed = this.draggedItemId && ids.some((id, index) => id !== this.itemIds[index])
      this.cancelDrag()
      if (changed) await this.saveOrder(ids)
    },
    async moveItemByKeyboard(event: KeyboardEvent, id: string) {
      if (!this.canReorder || this.busy || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
      event.preventDefault()
      this.cancelDrag()
      const ids = [...this.itemIds]
      const index = ids.indexOf(id)
      const target = index + (event.key === 'ArrowUp' ? -1 : 1)
      if (index < 0 || target < 0 || target >= ids.length) return
      ids.splice(index, 1)
      ids.splice(target, 0, id)
      await this.saveOrder(ids)
      await this.$nextTick()
      this.itemCards.get(id)?.querySelector<HTMLButtonElement>(`.${style.dragHandle}`)?.focus()
    },
    async saveOrder(ids: string[]) {
      if (!this.active || !this.canReorder || this.busy) return
      this.reordering = true
      this.previewIds = ids
      this.error = ''
      try {
        await this.store.reorderChecklistItems(this.active.id, ids)
      } catch (error) {
        this.error =
          error instanceof Error ? error.message : 'Не удалось сохранить порядок пунктов.'
      } finally {
        this.previewIds = []
        this.reordering = false
      }
    },

    completedCount(items: ChecklistItem[]) {
      return items.filter((item) => item.checked).length
    },
    openCreate() {
      if (!this.canManage || this.busy) return
      this.formError = ''
      this.attaching = false
      this.title = ''
      this.creating = true
    },
    openAttach() {
      if (!this.canAttach || this.busy) return
      this.formError = ''
      this.sourceChecklist = this.checklistOptions[0]?.value || ''
      this.attaching = true
    },

    startEditTitleChecklist() {
      if (!this.canManage || this.attachedOnly || !this.active || this.busy) return
      this.formError = ''
      this.editingChecklistId = this.active.id
      this.editChecklistTitle = this.active.title
    },

    startEdit(item: ChecklistItem) {
      if (!this.canManage || this.busy) return
      this.formError = ''
      this.editingItem = item
      this.editTitle = item.title
    },
  },
})
</script>
