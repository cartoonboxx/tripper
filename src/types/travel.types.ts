import type { Categories } from './category.types'
import type { Checklist, Expense, Participant, Place, PlanEvent, Profile, Trip } from './trip.types'

export interface TravelState {
  trips: Trip[]
  events: PlanEvent[]
  places: Place[]
  participants: Participant[]
  expenses: Expense[]
  checklists: Checklist[]
  categories: Categories
  profile: Profile
}
