import type { DayAnalysisInput } from '@/types/analysis.types'
import type { Place, PlanEvent, Trip } from '@/types/trip.types'

export function createAnalysisInput(
  trip: Trip,
  date: string,
  events: PlanEvent[],
  places: Place[],
): DayAnalysisInput {
  return {
    tripId: trip.id,
    tripName: trip.name,
    country: trip.country,
    date,
    currency: 'RUB',
    events: events
      .filter((event) => event.tripId === trip.id && event.day === date)
      .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
      .map((event) => {
        const matches = places.filter((place) => place.name === event.place)
        const place = event.placeId
          ? places.find((place) => place.id === event.placeId)
          : matches.length === 1
            ? matches[0]
            : undefined
        return {
          id: event.id,
          title: event.title,
          start: event.start,
          end: event.end,
          endDay: event.endDay || event.day,
          place: event.place,
          description: event.description,
          category: place?.category || '',
          address: place?.address || '',
          placeDescription: place?.description || '',
          ...(place?.coordinates
            ? {
                coordinates: {
                  latitude: place.coordinates.latitude,
                  longitude: place.coordinates.longitude,
                },
              }
            : {}),
        }
      }),
  }
}
