import {
  initialTrips,
  initialEvents,
  initialPlaces,
  initialChecklists,
  initialParticipants,
  initialExpenses,
} from '@/data/trips.data'
import { defaultCategories } from '@/data/categories.data'
import type { CategoryDomain } from '@/types/category.types'

function freezeSnapshot<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const nested of Object.values(value)) freezeSnapshot(nested)
    Object.freeze(value)
  }
  return value
}

export function createTravelState() {
  const places = structuredClone(initialPlaces)
  const events = structuredClone(initialEvents)
  const expenses = structuredClone(initialExpenses)
  const categories = structuredClone(defaultCategories)
  const records = { places, expenses }
  for (const domain of Object.keys(categories) as CategoryDomain[]) {
    const stored = records[domain].map((record) => record.category)
    for (const value of stored) {
      if (typeof value !== 'string') continue
      const name = value.trim().replace(/\s+/g, ' ')
      if (
        name &&
        !categories[domain].some(
          (category) => category.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'),
        )
      )
        categories[domain].push(name)
    }
  }

  return {
    trips: freezeSnapshot(structuredClone(initialTrips)),
    events: freezeSnapshot(events),
    categories: freezeSnapshot(categories),
    places: freezeSnapshot(places),
    checklists: freezeSnapshot(structuredClone(initialChecklists)),
    participants: freezeSnapshot(structuredClone(initialParticipants)),
    expenses: freezeSnapshot(expenses),
    profile: freezeSnapshot({ name: 'Александр', email: 'alex@example.com' }),
    toast: '',
  }
}
