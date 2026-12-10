import { defineStore } from 'pinia'
import type { Trip, PlanEvent, Place, Participant, SelectOption } from '@/types/trip.types'
import type { TravelState } from '@/types/travel.types'
import type { CategoryDomain } from '@/types/category.types'
import { initialChecklists } from '@/data/trips.data'
import { defaultCategories } from '@/data/categories.data'

export const useTravelStore = defineStore('travel', {
  state(): TravelState {
    return {
      trips: [],
      events: [],
      places: [],
      participants: [],
      expenses: [],
      checklists: structuredClone(initialChecklists),
      categories: structuredClone(defaultCategories),
      profile: { name: '', email: '' },
    }
  },
  getters: {
    sortedTrips(): Trip[] {
      return [...this.trips].sort((a, b) => a.start.localeCompare(b.start))
    },
  },
  actions: {
    imageForEvent(event: PlanEvent): string {
      return this.placeForEvent(event)?.image || event.image
    },
    placeForEvent(event: PlanEvent): Place | undefined {
      if (event.placeId) return this.places.find((place) => place.id === event.placeId)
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
