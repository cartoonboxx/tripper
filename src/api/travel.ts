import { photoUrl } from '@/api/media'
import apiModule, { type ApiResponse } from './apiModule'
import type { ApiRequestOptions } from './apiModule.types'
import type {
  ApiCategory,
  ApiChecklist,
  ApiEvent,
  ApiExpense,
  ApiMember,
  ApiPlace,
  ApiTrip,
} from '@/types/travelApi.types'
import type { Categories } from '@/types/category.types'
import type { Checklist, Trip, PlanEvent } from '@/types/trip.types'

async function allPages<T>(
  path: string,
  signal: AbortSignal,
  params: ApiRequestOptions['params'] = {},
): Promise<T[]> {
  const items: T[] = []
  const cursors = new Set<string>()
  let cursor: string | undefined
  do {
    const response = await apiModule.get<ApiResponse<T[]>>(path, {
      signal,
      notify: false,
      params: { ...params, limit: 100, cursor },
    })
    items.push(...response.data)
    const next = response.meta?.nextCursor
    cursor = typeof next === 'string' && next ? next : undefined
    if (cursor && cursors.has(cursor)) throw new Error('Сервер вернул повторный курсор.')
    if (cursor) cursors.add(cursor)
  } while (cursor)
  return items
}

export function mapChecklist(row: ApiChecklist): Checklist {
  return {
    id: row.id,
    tripId: row.tripId ?? '',
    title: row.title,
    items: [...row.items]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((item) => ({ id: item.id, title: item.title, checked: item.checked })),
  }
}

export function mapTrip(row: ApiTrip): Trip {
  const today = new Date().toLocaleDateString('sv-SE')
  return {
    id: row.id,
    name: row.name,
    country: row.country,
    start: row.startDate,
    end: row.endDate,
    image: photoUrl(row.photo),
    notes: row.notes ?? '',
    role: row.role,
    status: row.startDate <= today ? 'active' : 'upcoming',
    archived: row.archived ?? false,
  }
}

export function mapEvent(event: ApiEvent): PlanEvent {
  return {
    id: event.id,
    tripId: event.tripId,
    title: event.title,
    day: event.startDate,
    endDay: event.endDate || event.startDate,
    start: event.startTime.slice(0, 5),
    end: event.endTime.slice(0, 5),
    placeId: event.placeId ?? undefined,
    place: event.placeLabelSnapshot || '',
    description: event.description,
    image: photoUrl(event.photo),
  }
}

export async function fetchTravelData(signal: AbortSignal) {
  const [tripRows, categoryRows, placeRows, personalChecklists] = await Promise.all([
    allPages<ApiTrip>('trips', signal),
    allPages<ApiCategory>('categories', signal, { includeHidden: 'true' }),
    allPages<ApiPlace>('places', signal),
    allPages<ApiChecklist>('checklists', signal),
  ])
  const details = await Promise.all(
    tripRows.map(async (trip) => {
      const path = `trips/${encodeURIComponent(trip.id)}`
      const [events, participants, expenses, checklists] = await Promise.all([
        allPages<ApiEvent>(`${path}/events`, signal),
        allPages<ApiMember>(`${path}/members`, signal),
        allPages<ApiExpense>(`${path}/expenses`, signal),
        allPages<ApiChecklist>('checklists', signal, { tripId: trip.id }),
      ])
      return { events, participants, expenses, checklists }
    }),
  )
  const categoryName = (id: string | null) =>
    categoryRows.find((row) => row.id === id)?.name ?? 'Без категории'
  const categories: Categories = { expenses: [], places: [] }
  const categoryRecords = categoryRows.filter((row) => row.isActive !== false)
  for (const row of categoryRecords) {
    if (!categories[row.domain].includes(row.name)) categories[row.domain].push(row.name)
  }
  const trips = tripRows.map(mapTrip)
  return {
    trips,
    categories,
    categoryRecords,
    places: placeRows.map((row) => ({
      id: row.id,
      name: row.name,
      categoryId: row.categoryId,
      category: categoryName(row.categoryId),
      address: row.address,
      description: row.description,
      image: photoUrl(row.photo),
      ...(row.latitude !== null && row.longitude !== null
        ? {
            coordinates: { latitude: Number(row.latitude), longitude: Number(row.longitude) },
          }
        : {}),
    })),
    events: details.flatMap((detail) => detail.events.map(mapEvent)),
    participants: details.flatMap((detail) =>
      detail.participants.map((row) => ({
        id: row.userId,
        tripId: row.tripId,
        name: row.name,
        email: row.email,
        role: row.role,
        color: row.avatarColor,
      })),
    ),
    expenses: details.flatMap((detail) =>
      detail.expenses.map((row) => ({
        id: row.id,
        tripId: row.tripId,
        title: row.title,
        category: categoryName(row.categoryId),
        categoryId: row.categoryId,
        amount: Number(row.amount),
      })),
    ),
    checklists: [...personalChecklists, ...details.flatMap((detail) => detail.checklists)].map(
      mapChecklist,
    ),
  }
}
