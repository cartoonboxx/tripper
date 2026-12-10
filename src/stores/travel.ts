import { defineStore } from 'pinia'
import type { Trip, PlanEvent, Place, Participant, SelectOption } from '@/types/trip.types'
import type { TravelState } from '@/types/travel.types'
import type { CategoryDomain } from '@/types/category.types'
import { initialChecklists } from '@/data/trips.data'
import { defaultCategories } from '@/data/categories.data'

export const useTravelStore = defineStore('travel', {
  state: (): TravelState => ({
    trips: [],
    events: [],
    places: [],
    participants: [],
    expenses: [],
    checklists: structuredClone(initialChecklists),
    categories: structuredClone(defaultCategories),
    profile: { name: '', email: '' },
  }),
  getters: {
    sortedTrips: (state: TravelState): Trip[] =>
      [...state.trips].sort((a, b) => a.start.localeCompare(b.start)),
    imageForEvent(): (event: PlanEvent) => string {
      return (event) => this.placeForEvent(event)?.image || event.image
    },
    placeForEvent:
      (state: TravelState) =>
      (event: PlanEvent): Place | undefined => {
        if (event.placeId) return state.places.find((place) => place.id === event.placeId)
        const matches = state.places.filter((place) => place.name === event.place)
        return matches.length === 1 ? matches[0] : undefined
      },
    categoryOptions:
      (state: TravelState) =>
      (domain: CategoryDomain): SelectOption[] =>
        state.categories[domain].map((value) => ({ label: value, value })),
    members:
      (state: TravelState) =>
      (tripId: string): Participant[] =>
        state.participants.filter((member) => member.tripId === tripId),
    editable:
      (state: TravelState) =>
      (tripId: string): boolean =>
        state.trips.find((trip) => trip.id === tripId)?.role === 'organizer',
    placesForTrip:
      (state: TravelState) =>
      (tripId: string): Place[] => {
        const ids = new Set(
          state.events.filter((event) => event.tripId === tripId).map((event) => event.placeId),
        )
        return state.places.filter((place) => ids.has(place.id))
      },
    tripsForPlace:
      (state: TravelState) =>
      (placeId: string): Trip[] => {
        const ids = new Set(
          state.events.filter((event) => event.placeId === placeId).map((event) => event.tripId),
        )
        return state.trips.filter((trip) => ids.has(trip.id))
      },
  },
})
