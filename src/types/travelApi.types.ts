import type { CategoryDomain } from './category.types'
import type { ChecklistItem, MemberRole, Profile } from './trip.types'

export interface ApiProfile extends Profile {
  id: string
}
export interface ApiTrip {
  archived?: boolean
  id: string
  name: string
  country: string
  startDate: string
  endDate: string
  photo: string | null
  notes: string | null
  role: MemberRole
}
export interface ApiCategory {
  isActive?: boolean
  ownerId?: string | null
  id: string
  domain: CategoryDomain
  name: string
}
export interface ApiPlace {
  id: string
  name: string
  categoryId: string | null
  address: string
  latitude: string | number | null
  longitude: string | number | null
  photo: string | null
  description: string
}
export interface ApiEvent {
  id: string
  tripId: string
  title: string
  placeId: string | null
  placeLabelSnapshot: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  description: string
  photo: string | null
}
export interface ApiMember {
  tripId: string
  userId: string
  role: MemberRole
  name: string
  email: string
  avatarColor: string
}
export interface ApiExpense {
  id: string
  tripId: string
  title: string
  categoryId: string | null
  amount: string
}
export interface ApiChecklistItem extends ChecklistItem {
  position?: number
}

export interface ApiChecklist {
  id: string
  tripId: string | null
  title: string
  items: ApiChecklistItem[]
}

export interface SaveTripPayload {
  name: string
  country: string
  startDate: string
  endDate: string
  notes: string
  photo: string
}

export interface SaveEventPayload {
  title: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  placeId: string | null
  placeLabelSnapshot: string | null
  description: string
  photo: string
}

export interface ApiDayCost {
  calculatedAt: string
  isCurrent: boolean
  costs: { eventId: string; amount: string }[]
}

export interface SavePlacePayload {
  photo?: string
  name: string
  categoryId: string
  address: string
  latitude: string
  longitude: string
  description: string
}

export interface ApiInvitation {
  id: string
  tripId: string
  url: string
  expiresAt: string
  maxUses: number
}

export interface ApiInvitationPreview {
  trip: Pick<ApiTrip, 'name' | 'country' | 'startDate' | 'endDate'>
  expiresAt: string
}
