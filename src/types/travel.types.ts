import type { Categories, Category } from './category.types'
import type { Checklist, Expense, Participant, Place, PlanEvent, Profile, Trip } from './trip.types'

export interface TravelState {
  userId: string
  loading: boolean
  loaded: boolean
  error: string
  trips: Trip[]
  events: PlanEvent[]
  places: Place[]
  participants: Participant[]
  expenses: Expense[]
  checklists: Checklist[]
  categoryRecords: Category[]
  categories: Categories
  profile: Profile
}

export interface TravelLoadRequest {
  controller: AbortController
  promise: Promise<void>
}
