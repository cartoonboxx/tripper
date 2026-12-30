import apiModule, { type ApiResponse } from '@/api/apiModule'
import { mapChecklist } from '@/api/travel'
import type { Checklist } from '@/types/trip.types'
import type { ApiChecklist, ApiChecklistItem } from '@/types/travelApi.types'
import type { TravelState } from '@/types/travel.types'
import { editOffline, shouldQueueEdits } from './offline'

interface ChecklistStore extends TravelState {
  setChecklist(row: ApiChecklist): Checklist
}

function findChecklist(lists: Checklist[], id: string) {
  const list = lists.find((row) => row.id === id)
  if (!list) throw new Error('Чек-лист не найден')
  return list
}

export const checklistActions = {
  setChecklist(this: ChecklistStore, row: ApiChecklist): Checklist {
    const checklist = mapChecklist(row)
    const index = this.checklists.findIndex((list) => list.id === checklist.id)
    if (index === -1) this.checklists.push(checklist)
    else this.checklists.splice(index, 1, checklist)
    return checklist
  },
  async saveChecklist(
    this: ChecklistStore,
    title: string,
    tripId: string | null = null,
    id?: string,
  ): Promise<Checklist> {
    if (shouldQueueEdits()) {
      const listId = id ?? crypto.randomUUID()
      const lists = await editOffline(this, (lists) => {
        if (id) {
          const list = findChecklist(lists, id)
          list.title = title.trim()
          return {
            method: 'PATCH',
            path: `checklists/${encodeURIComponent(id)}`,
            body: { title: list.title },
          }
        }
        lists.push({ id: listId, title: title.trim(), tripId: tripId ?? '', items: [] })
        return {
          method: 'POST',
          path: 'checklists',
          body: { title: title.trim(), tripId, clientId: listId },
        }
      })
      return findChecklist(lists, listId)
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
  async copyChecklist(this: ChecklistStore, id: string, tripId: string): Promise<Checklist> {
    const userId = this.userId
    const response = await apiModule.post<ApiResponse<ApiChecklist>>(
      `checklists/${encodeURIComponent(id)}/copy`,
      { tripId },
      { notify: false },
    )
    if (this.userId !== userId) throw new Error('Аккаунт изменился. Откройте чек-листы заново.')
    return this.setChecklist(response.data)
  },
  async deleteChecklist(this: ChecklistStore, id: string): Promise<void> {
    if (shouldQueueEdits()) {
      await editOffline(this, (lists) => {
        const index = lists.findIndex((list) => list.id === id)
        if (index !== -1) lists.splice(index, 1)
        return { method: 'DELETE', path: `checklists/${encodeURIComponent(id)}` }
      })
      return
    }
    const userId = this.userId
    await apiModule.delete(`checklists/${encodeURIComponent(id)}`, { notify: false })
    if (this.userId !== userId) return
    this.checklists = this.checklists.filter((list) => list.id !== id)
  },
  async addChecklistItem(this: ChecklistStore, id: string, title: string): Promise<void> {
    if (shouldQueueEdits()) {
      await editOffline(this, (lists) => {
        const list = findChecklist(lists, id)
        const clientId = crypto.randomUUID()
        list.items.push({ id: clientId, title: title.trim(), checked: false })
        return {
          method: 'POST',
          path: `checklists/${encodeURIComponent(id)}/items`,
          body: { title: title.trim(), clientId },
        }
      })
      return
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
    this: ChecklistStore,
    id: string,
    itemId: string,
    payload: { title?: string; checked?: boolean },
  ): Promise<void> {
    if (shouldQueueEdits()) {
      await editOffline(this, (lists) => {
        const list = findChecklist(lists, id)
        const item = list.items.find((row) => row.id === itemId)
        if (!item) throw new Error('Пункт не найден')
        Object.assign(item, payload)
        return {
          method: 'PATCH',
          path: `checklists/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
          body: payload,
        }
      })
      return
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
  async deleteChecklistItem(this: ChecklistStore, id: string, itemId: string): Promise<void> {
    if (shouldQueueEdits()) {
      await editOffline(this, (lists) => {
        const list = findChecklist(lists, id)
        list.items = list.items.filter((row) => row.id !== itemId)
        return {
          method: 'DELETE',
          path: `checklists/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
        }
      })
      return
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
  async reorderChecklistItems(this: ChecklistStore, id: string, itemIds: string[]): Promise<void> {
    if (shouldQueueEdits()) {
      await editOffline(this, (lists) => {
        const list = findChecklist(lists, id)
        list.items.sort((a, b) => itemIds.indexOf(a.id) - itemIds.indexOf(b.id))
        return {
          method: 'PUT',
          path: `checklists/${encodeURIComponent(id)}/item-order`,
          body: { itemIds },
        }
      })
      return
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
}
