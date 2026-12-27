import { editOffline, flushChanges, forgetTravel, queueEdits, cloneLists } from './offline'
import { photoUrl } from '@/api/media'
import type { ExpenseForm, ExpenseSummary } from '@/types/expense.types'
import { defineStore } from 'pinia'
import apiModule, { type ApiResponse } from '@/api/apiModule'
import { fetchTravelData, mapTrip, mapEvent, mapChecklist } from '@/api/travel'
import { initialChecklists } from '@/data/trips.data'
import { defaultCategories } from '@/data/categories.data'
import type {
  Trip,
  PlanEvent,
  Place,
  Participant,
  SelectOption,
  Profile,
  Checklist,
} from '@/types/trip.types'
import type { TravelState, TravelLoadRequest } from '@/types/travel.types'
import type { Category, CategoryDomain } from '@/types/category.types'
import type {
  ApiInvitation,
  ApiChecklist,
  ApiChecklistItem,
  ApiPlace,
  SavePlacePayload,
  ApiProfile,
  ApiTrip,
  SaveTripPayload,
  ApiEvent,
  ApiExpense,
  SaveEventPayload,
} from '@/types/travelApi.types'

const loadRequests = new WeakMap<object, TravelLoadRequest>()

export const useTravelStore = defineStore('travel', {
  state(): TravelState {
    return {
      userId: '',
      loading: false,
      loaded: false,
      error: '',
      trips: [],
      events: [],
      places: [],
      participants: [],
      expenses: [],
      checklists: structuredClone(initialChecklists),
      categories: structuredClone(defaultCategories),
      categoryRecords: [],
      profile: { name: '', email: '', avatarColor: '#e9dfcf' },
    }
  },
  getters: {
    sortedTrips(): Trip[] {
      return [...this.trips].sort((a, b) => a.start.localeCompare(b.start))
    },
  },
  actions: {
    // checklists
    setChecklist(row: ApiChecklist): Checklist {
      const checklist = mapChecklist(row)
      const index = this.checklists.findIndex((list) => list.id === checklist.id)
      if (index === -1) this.checklists.push(checklist)
      else this.checklists.splice(index, 1, checklist)
      return checklist
    },
    async saveChecklist(
      title: string,
      tripId: string | null = null,
      id?: string,
    ): Promise<Checklist> {
      if (queueEdits.value || !navigator.onLine) {
        const lists = cloneLists(this.checklists)
        const listId = id ?? crypto.randomUUID()
        const list = lists.find((row) => row.id === listId)
        if (list) {
          list.title = title.trim()
          await editOffline(
            this,
            { method: 'PATCH', path: 'checklists/' + listId, body: { title: list.title } },
            lists,
          )
          return list
        }
        const created = { id: listId, title: title.trim(), tripId: tripId ?? '', items: [] }
        lists.push(created)
        await editOffline(
          this,
          {
            method: 'POST',
            path: 'checklists',
            body: { title: created.title, tripId, clientId: listId },
          },
          lists,
        )
        return created
      }
      const userId = this.userId
      let response: ApiResponse<ApiChecklist>
      if (id) {
        response = await apiModule.patch<ApiResponse<ApiChecklist>>(
          `checklists/${encodeURIComponent(id)}`,
          { title: title.trim() },
          { notify: false },
        )
      } else {
        response = await apiModule.post<ApiResponse<ApiChecklist>>(
          'checklists',
          { title: title.trim(), tripId },
          { notify: false },
        )
      }
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте чек-листы заново.')
      return this.setChecklist(response.data)
    },
    async copyChecklist(id: string, tripId: string): Promise<Checklist> {
      const userId = this.userId
      const response = await apiModule.post<ApiResponse<ApiChecklist>>(
        `checklists/${encodeURIComponent(id)}/copy`,
        { tripId },
        { notify: false },
      )
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте чек-листы заново.')
      return this.setChecklist(response.data)
    },
    async deleteChecklist(id: string): Promise<void> {
      if (queueEdits.value || !navigator.onLine) {
        const lists = cloneLists(this.checklists)
        return editOffline(
          this,
          { method: 'DELETE', path: 'checklists/' + id },
          lists.filter((row) => row.id !== id),
        )
      }
      const userId = this.userId
      await apiModule.delete(`checklists/${encodeURIComponent(id)}`, { notify: false })
      if (this.userId !== userId) return
      this.checklists = this.checklists.filter((list) => list.id !== id)
    },
    async addChecklistItem(id: string, title: string): Promise<void> {
      if (queueEdits.value || !navigator.onLine) {
        const lists = cloneLists(this.checklists)
        const list = lists.find((row) => row.id === id)
        if (!list) throw new Error('Чек-лист не найден')
        const clientId = crypto.randomUUID()
        list.items.push({ id: clientId, title: title.trim(), checked: false })
        return editOffline(
          this,
          {
            method: 'POST',
            path: 'checklists/' + id + '/items',
            body: { title: title.trim(), clientId },
          },
          lists,
        )
      }
      const userId = this.userId
      const response = await apiModule.post<ApiResponse<ApiChecklistItem>>(
        `checklists/${encodeURIComponent(id)}/items`,
        { title: title.trim() },
        { notify: false },
      )
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте чек-листы заново.')
      const checklist = this.checklists.find((list) => list.id === id)
      if (!checklist) return
      const item = response.data
      checklist.items.push({ id: item.id, title: item.title, checked: item.checked })
    },
    async updateChecklistItem(
      id: string,
      itemId: string,
      payload: { title?: string; checked?: boolean },
    ): Promise<void> {
      if (queueEdits.value || !navigator.onLine) {
        const lists = cloneLists(this.checklists)
        const list = lists.find((row) => row.id === id)
        if (!list) throw new Error('Чек-лист не найден')
        const item = list.items.find((row) => row.id === itemId)
        if (!item) throw new Error('Пункт не найден')
        Object.assign(item, payload)
        return editOffline(
          this,
          { method: 'PATCH', path: 'checklists/' + id + '/items/' + itemId, body: payload },
          lists,
        )
      }
      const userId = this.userId
      const response = await apiModule.patch<ApiResponse<ApiChecklistItem>>(
        `checklists/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
        payload,
        { notify: false },
      )
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте чек-листы заново.')
      const checklist = this.checklists.find((list) => list.id === id)
      const index = checklist?.items.findIndex((item) => item.id === itemId) ?? -1
      if (!checklist || index === -1) return
      const item = response.data
      checklist.items.splice(index, 1, { id: item.id, title: item.title, checked: item.checked })
    },
    async deleteChecklistItem(id: string, itemId: string): Promise<void> {
      if (queueEdits.value || !navigator.onLine) {
        const lists = cloneLists(this.checklists)
        const list = lists.find((row) => row.id === id)
        if (!list) throw new Error('Чек-лист не найден')
        list.items = list.items.filter((row) => row.id !== itemId)
        return editOffline(
          this,
          { method: 'DELETE', path: 'checklists/' + id + '/items/' + itemId },
          lists,
        )
      }
      const userId = this.userId
      await apiModule.delete(
        `checklists/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
        { notify: false },
      )
      if (this.userId !== userId) return
      const checklist = this.checklists.find((list) => list.id === id)
      if (checklist) checklist.items = checklist.items.filter((item) => item.id !== itemId)
    },
    async reorderChecklistItems(id: string, itemIds: string[]): Promise<void> {
      if (queueEdits.value || !navigator.onLine) {
        const lists = cloneLists(this.checklists)
        const list = lists.find((row) => row.id === id)
        if (!list) throw new Error('Чек-лист не найден')
        list.items.sort((a, b) => itemIds.indexOf(a.id) - itemIds.indexOf(b.id))
        return editOffline(
          this,
          { method: 'PUT', path: 'checklists/' + id + '/item-order', body: { itemIds } },
          lists,
        )
      }
      const userId = this.userId
      const response = await apiModule.put<ApiResponse<ApiChecklist>>(
        `checklists/${encodeURIComponent(id)}/item-order`,
        { itemIds },
        { notify: false },
      )
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте чек-листы заново.')
      this.setChecklist(response.data)
    },
    // categories
    async addCategory(domain: CategoryDomain, name: string): Promise<Category> {
      const userId = this.userId
      const response = await apiModule.post<ApiResponse<Category>>(
        'categories',
        { domain, name: name.trim() },
        { notify: false },
      )

      if (this.userId !== userId) {
        throw new Error('Аккаунт изменился. Откройте настройки заново.')
      }

      const category = response.data
      const index = this.categoryRecords.findIndex((item) => item.id === category.id)
      if (index === -1) {
        this.categoryRecords.push(category)
      } else {
        this.categoryRecords.splice(index, 1, category)
      }
      if (!this.categories[category.domain].includes(category.name)) {
        this.categories[category.domain].push(category.name)
      }

      return category
    },
    async deleteCategory(id: string): Promise<void> {
      const category = this.categoryRecords.find((item) => item.id === id)
      if (
        !category ||
        !this.userId ||
        (category.ownerId !== null && category.ownerId !== this.userId)
      )
        throw new Error('Можно удалять только свои категории.')
      const userId = this.userId
      await apiModule.delete(`categories/${encodeURIComponent(id)}`, { notify: false })
      if (this.userId !== userId) return
      this.categoryRecords = this.categoryRecords.filter((item) => item.id !== id)
      if (
        !this.categoryRecords.some(
          (item) => item.domain === category.domain && item.name === category.name,
        )
      ) {
        this.categories[category.domain] = this.categories[category.domain].filter(
          (name) => name !== category.name,
        )
      }
    },
    // places
    async savePlace(payload: SavePlacePayload, id?: string): Promise<Place> {
      const userId = this.userId
      let response: ApiPlace
      if (id) {
        response = await apiModule.patch<ApiPlace>(`places/${encodeURIComponent(id)}`, payload, {
          notify: false,
        })
      } else {
        response = await apiModule.post<ApiPlace>('places', payload, { notify: false })
      }
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте места заново.')
      const row = response
      const index = this.places.findIndex((place) => place.id === row.id)
      const previous = this.places[index]
      const place: Place = {
        categoryId: row.categoryId,
        id: row.id,
        name: row.name,
        category:
          this.categoryRecords.find((category) => category.id === row.categoryId)?.name ??
          (previous?.categoryId === row.categoryId ? previous?.category : undefined) ??
          'Без категории',
        address: row.address,
        description: row.description,
        image: photoUrl(row.photo),
        ...(row.latitude !== null && row.longitude !== null
          ? { coordinates: { latitude: Number(row.latitude), longitude: Number(row.longitude) } }
          : {}),
      }
      if (index === -1) {
        this.places.push(place)
      } else {
        this.places.splice(index, 1, place)
      }
      return place
    },
    async deletePlace(id: string): Promise<void> {
      const userId = this.userId
      await apiModule.delete(`places/${encodeURIComponent(id)}`, { notify: false })
      if (this.userId !== userId) return
      this.places = this.places.filter((place) => place.id !== id)
      for (const event of this.events) {
        if (event.placeId === id) event.placeId = undefined
      }
    },
    async createInvitation(tripId: string): Promise<ApiInvitation> {
      const response = await apiModule.post<ApiResponse<ApiInvitation>>(
        `trips/${encodeURIComponent(tripId)}/invitations`,
        { expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(), maxUses: 10 },
        { notify: false },
      )
      return response.data
    },
    async revokeInvitation(tripId: string, id: string) {
      await apiModule.delete(
        `trips/${encodeURIComponent(tripId)}/invitations/${encodeURIComponent(id)}`,
        { notify: false },
      )
    },
    async acceptInvitation(token: string) {
      const response = await apiModule.post<ApiResponse<ApiTrip>>(
        `invitations/${encodeURIComponent(token)}/accept`,
        undefined,
        { notify: false },
      )
      this.loaded = false
      return response.data.id
    },
    async removeMember(tripId: string, id: string): Promise<void> {
      if (!this.editable(tripId)) throw new Error('Удалять участников может только организатор.')
      const userId = this.userId
      await apiModule.delete(
        `trips/${encodeURIComponent(tripId)}/members/${encodeURIComponent(id)}`,
        { notify: false },
      )
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте поездку заново.')
      this.participants = this.participants.filter(
        (member) => member.tripId !== tripId || member.id !== id,
      )
    },
    // events
    async saveEvent(tripId: string, payload: SaveEventPayload, id?: string): Promise<PlanEvent> {
      const userId = this.userId
      const path = `trips/${encodeURIComponent(tripId)}/events`
      let response: ApiResponse<ApiEvent>

      if (id) {
        response = await apiModule.patch<ApiResponse<ApiEvent>>(
          `${path}/${encodeURIComponent(id)}`,
          payload,
          { notify: false },
        )
      } else {
        response = await apiModule.post<ApiResponse<ApiEvent>>(path, payload, { notify: false })
      }

      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте план заново.')

      const event = mapEvent(response.data)
      const index = this.events.findIndex((item) => item.id === event.id && item.tripId === tripId)
      if (index === -1) {
        this.events.push(event)
      } else {
        this.events.splice(index, 1, event)
      }
      return event
    },
    async deleteEvent(tripId: string, id: string): Promise<void> {
      const userId = this.userId
      await apiModule.delete(
        `trips/${encodeURIComponent(tripId)}/events/${encodeURIComponent(id)}`,
        { notify: false },
      )

      if (this.userId !== userId) return
      this.events = this.events.filter((event) => event.tripId !== tripId || event.id !== id)
    },
    async reorderEvents(tripId: string, day: string, eventIds: string[]): Promise<void> {
      const userId = this.userId
      const response = await apiModule.put<ApiResponse<ApiEvent[]>>(
        `trips/${encodeURIComponent(tripId)}/days/${encodeURIComponent(day)}/event-order`,
        { eventIds },
        { notify: false },
      )

      if (this.userId !== userId) return
      this.events = this.events.filter((event) => event.tripId !== tripId || event.day !== day)
      this.events.push(...response.data.map(mapEvent))
    },

    // profile
    setProfile(profile: ApiProfile) {
      this.profile = {
        name: profile.name,
        email: profile.email,
        avatarColor: profile.avatarColor || '#e9dfcf',
      }

      for (const participant of this.participants) {
        if (participant.id === profile.id) {
          participant.name = this.profile.name
          participant.email = this.profile.email
          participant.color = this.profile.avatarColor
        }
      }
    },
    async saveProfile(payload: Profile): Promise<void> {
      const userId = this.userId
      const response = await apiModule.patch<ApiResponse<ApiProfile>>('users/me', payload, {
        notify: false,
      })

      if (this.userId !== userId) {
        throw new Error('Аккаунт изменился. Откройте настройки заново.')
      }

      this.setProfile(response.data)
    },
    async loadData(profile: ApiProfile, force = false): Promise<void> {
      if (this.userId && this.userId !== profile.id) {
        this.clearData()
      }

      this.userId = profile.id
      this.setProfile(profile)

      const request = loadRequests.get(this)
      if (request) return request.promise
      if (this.loaded && !force) return

      const controller = new AbortController()
      const promise = this.loadTravelData(controller)

      loadRequests.set(this, { controller, promise })
      return promise
    },

    // travels
    async loadTravelData(controller: AbortController): Promise<void> {
      this.loading = true
      this.error = ''

      try {
        if (typeof indexedDB !== 'undefined') await flushChanges(this.userId)
        controller.signal.throwIfAborted()
        const data = await fetchTravelData(controller.signal)
        controller.signal.throwIfAborted()

        this.$patch({ ...data, loaded: true, loading: false })
      } catch (error) {
        if (!controller.signal.aborted) {
          this.error = error instanceof Error ? error.message : 'Не удалось загрузить данные.'
        }

        throw error
      } finally {
        const request = loadRequests.get(this)
        if (request?.controller === controller) {
          loadRequests.delete(this)
          this.loading = false
        }
      }
    },
    clearData() {
      forgetTravel()
      const request = loadRequests.get(this)
      request?.controller.abort()

      loadRequests.delete(this)
      this.$reset()
    },
    async saveTrip(payload: SaveTripPayload, id?: string): Promise<Trip> {
      const userId = this.userId
      let response: ApiResponse<ApiTrip>

      if (id) {
        response = await apiModule.patch<ApiResponse<ApiTrip>>(
          `trips/${encodeURIComponent(id)}`,
          payload,
          { notify: false },
        )
      } else {
        response = await apiModule.post<ApiResponse<ApiTrip>>('trips', payload, { notify: false })
      }

      if (this.userId !== userId) {
        throw new Error('Аккаунт изменился. Откройте поездку заново.')
      }

      const trip = mapTrip(response.data)
      const index = this.trips.findIndex((item) => item.id === trip.id)

      if (index === -1) {
        this.trips.push(trip)
      } else {
        this.trips.splice(index, 1, trip)
      }

      return trip
    },

    async setTripArchived(id: string, archived: boolean): Promise<void> {
      const userId = this.userId
      const response = await apiModule.patch<ApiResponse<ApiTrip>>(
        `trips/${encodeURIComponent(id)}`,
        { archived },
        { notify: false },
      )
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте поездки заново.')
      const index = this.trips.findIndex((trip) => trip.id === id)
      if (index !== -1) this.trips.splice(index, 1, mapTrip(response.data))
    },
    async deleteTrip(id: string): Promise<void> {
      const userId = this.userId
      await apiModule.delete(`trips/${encodeURIComponent(id)}`, { notify: false })
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте поездки заново.')
      this.trips = this.trips.filter((trip) => trip.id !== id)
      this.events = this.events.filter((event) => event.tripId !== id)
      this.expenses = this.expenses.filter((expense) => expense.tripId !== id)
      this.participants = this.participants.filter((member) => member.tripId !== id)
      this.checklists = this.checklists.filter((list) => list.tripId !== id)
    },

    // expenses
    async saveAnalysisExpenses(tripId: string): Promise<{ created: number; skipped: number }> {
      if (!this.editable(tripId)) throw new Error('Сохранять расходы может только организатор.')
      const userId = this.userId
      const response = await apiModule.post<{
        data: ApiExpense[]
        meta: { created: number; skipped: number }
      }>(`trips/${encodeURIComponent(tripId)}/expenses/from-analysis`, undefined, { notify: false })
      if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте расходы заново.')
      for (const expense of response.data) {
        const category = this.categoryRecords.find((item) => item.id === expense.categoryId)
        const saved = {
          id: expense.id,
          tripId: expense.tripId,
          title: expense.title,
          categoryId: expense.categoryId,
          category: category?.name || 'Без категории',
          amount: Number(expense.amount),
        }
        const index = this.expenses.findIndex(
          (item) => item.id === expense.id && item.tripId === tripId,
        )
        if (index === -1) this.expenses.push(saved)
        else this.expenses.splice(index, 1, saved)
      }
      return response.meta
    },
    async getExpenseSummary(tripId: string): Promise<ExpenseSummary> {
      const response = await apiModule.get<ApiResponse<ExpenseSummary>>(
        `trips/${encodeURIComponent(tripId)}/expenses/summary`,
        { notify: false },
      )
      return response.data
    },
    async addExpense(form: ExpenseForm, tripId: string) {
      await this.saveExpense(form, tripId)
    },
    async updateExpense(form: ExpenseForm, tripId: string, id: string) {
      await this.saveExpense(form, tripId, id)
    },
    async saveExpense(form: ExpenseForm, tripId: string, id?: string) {
      const userId = this.userId
      const path = `trips/${encodeURIComponent(tripId)}/expenses`
      const payload = {
        title: form.title.trim(),
        categoryId: form.category?.id ?? null,
        amount: String(form.amount),
      }
      let response: ApiResponse<ApiExpense>
      if (id) {
        response = await apiModule.patch<ApiResponse<ApiExpense>>(
          `${path}/${encodeURIComponent(id)}`,
          payload,
          { notify: false },
        )
      } else {
        response = await apiModule.post<ApiResponse<ApiExpense>>(path, payload, { notify: false })
      }

      if (this.userId !== userId) {
        throw new Error('Аккаунт изменился. Откройте расходы заново.')
      }

      const expense = response.data
      const category = this.categoryRecords.find((category) => category.id === expense.categoryId)
      const saved = {
        id: expense.id,
        tripId: expense.tripId,
        title: expense.title,
        categoryId: expense.categoryId,
        category: category?.name || form.category?.name || 'Без категории',
        amount: Number(expense.amount),
      }
      const index = this.expenses.findIndex(
        (item) => item.id === expense.id && item.tripId === tripId,
      )
      if (index === -1) {
        this.expenses.push(saved)
      } else {
        this.expenses.splice(index, 1, saved)
      }
    },
    async deleteExpense(tripId: string, id: string) {
      const userId = this.userId
      await apiModule.delete(
        `trips/${encodeURIComponent(tripId)}/expenses/${encodeURIComponent(id)}`,
        { notify: false },
      )
      if (this.userId !== userId) return
      this.expenses = this.expenses.filter(
        (expense) => expense.tripId !== tripId || expense.id !== id,
      )
    },
    imageForEvent(event: PlanEvent): string {
      return event.image || this.placeForEvent(event)?.image || ''
    },
    placeForEvent(event: PlanEvent): Place | undefined {
      if (event.placeId) {
        return this.places.find((place) => place.id === event.placeId)
      }

      const matches = this.places.filter((place) => place.name === event.place)

      return matches.length === 1 ? matches[0] : undefined
    },
    categoryOptions(domain: CategoryDomain): SelectOption[] {
      return this.categories[domain].map((value) => ({ label: value, value }))
    },
    members(tripId: string): Participant[] {
      return this.participants.filter((member) => member.tripId === tripId)
    },
    editable(tripId: string): boolean {
      return this.trips.find((trip) => trip.id === tripId)?.role === 'organizer'
    },
    visitedPlaceIds(now: number): Set<string> {
      const ids = new Set<string>()
      for (const event of this.events) {
        if (!event.placeId) continue
        const end = Date.parse(`${event.endDay || event.day}T${event.end}`)
        if (end <= now) ids.add(event.placeId)
      }
      return ids
    },
    placesForTrip(tripId: string): Place[] {
      const ids = new Set(
        this.events.filter((event) => event.tripId === tripId).map((event) => event.placeId),
      )

      return this.places.filter((place) => ids.has(place.id))
    },
    tripsForPlace(placeId: string): Trip[] {
      const ids = new Set(
        this.events.filter((event) => event.placeId === placeId).map((event) => event.tripId),
      )

      return this.trips.filter((trip) => ids.has(trip.id))
    },
  },
})
