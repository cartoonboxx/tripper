import type { Place } from '@/types/trip.types'
import type { PlaceArea } from './PlaceMapPicker/geocoding'

export function pointKey(place: Place) {
  const point = place.coordinates
  if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return ''
  return `${point.latitude},${point.longitude}`
}

export function groupByRegion(places: Place[], areas: Map<string, PlaceArea>) {
  const regions = new Map<string, Map<string, Place[]>>()
  for (const place of places) {
    const area = areas.get(pointKey(place))
    let region = area?.region || area?.country || 'Без региона'
    if (area?.region && area.country && area.country !== 'Россия') region += ', ' + area.country
    let city = area?.city || (area?.region ? 'За городом' : '')
    if (area?.region === 'Санкт-Петербург' || city === 'Санкт-Петербург') {
      region = 'Ленинградская область'
      if (!area?.city) city = 'Санкт-Петербург'
    }
    const cities = regions.get(region) ?? new Map<string, Place[]>()
    const items = cities.get(city) ?? []
    items.push(place)
    cities.set(city, items)
    regions.set(region, cities)
  }
  return Array.from(regions, ([label, cities]) => ({
    label,
    sections: Array.from(cities, ([title, places]) => ({ title, places })).sort((a, b) =>
      a.title.localeCompare(b.title, 'ru'),
    ),
  })).sort((a, b) => a.label.localeCompare(b.label, 'ru'))
}
