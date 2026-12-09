import { defineStore } from 'pinia'
import type { PlanEvent } from '@/types/trip.types'
import type { CategoryDomain } from '@/types/category.types'
import { createTravelState } from './travel.state'

const notificationTimers = new WeakMap<object, ReturnType<typeof setTimeout>>()

const createTravelStore = defineStore('travel', {
  state: createTravelState,
  getters: {
    sortedTrips: (state) => [...state.trips].sort((a, b) => a.start.localeCompare(b.start)),
    imageForEvent(): (event: PlanEvent) => string {
      return (event) => this.placeForEvent(event)?.image || event.image
    },
    placeForEvent: (state) => (event: PlanEvent) => {
      if (event.placeId) return state.places.find((place) => place.id === event.placeId)
      const matches = state.places.filter((place) => place.name === event.place)
      return matches.length === 1 ? matches[0] : undefined
    },
    categoryOptions: (state) => (domain: CategoryDomain) =>
      state.categories[domain].map((value) => ({ label: value, value })),
    members: (state) => (tripId: string) =>
      state.participants.filter((member) => member.tripId === tripId),
    editable: (state) => (tripId: string) =>
      state.trips.find((trip) => trip.id === tripId)?.role === 'organizer',
    placesForTrip: (state) => (tripId: string) => {
      const ids = new Set(
        state.events.filter((event) => event.tripId === tripId).map((event) => event.placeId),
      )
      return state.places.filter((place) => ids.has(place.id))
    },
    tripsForPlace: (state) => (placeId: string) => {
      const ids = new Set(
        state.events.filter((event) => event.placeId === placeId).map((event) => event.tripId),
      )
      return state.trips.filter((trip) => ids.has(trip.id))
    },
  },
  actions: {
    notify(message: string) {
      this.toast = message
      clearTimeout(notificationTimers.get(this))
      notificationTimers.set(
        this,
        setTimeout(() => {
          this.toast = ''
          notificationTimers.delete(this)
        }, 3500),
      )
    },
  },
})

export type TravelStore = ReturnType<typeof createTravelStore>

export function useTravelStore(...args: Parameters<typeof createTravelStore>) {
  const store = createTravelStore(...args)
  return store
}

useTravelStore.$id = createTravelStore.$id
