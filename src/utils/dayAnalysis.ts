import type { DayAnalysis, DayAnalysisInput } from '../types/analysis.types.ts'

export const ANALYSIS_VERSION = 1
export const ANALYSIS_ENDPOINT = '/api/ai/day-analysis'

export function analysisKey(input: DayAnalysisInput): string {
  return JSON.stringify([input.tripId, input.date])
}

export function analysisFingerprint(input: DayAnalysisInput): string {
  // The actual normalized input is compared, avoiding hash collisions and image-only changes.
  return JSON.stringify([ANALYSIS_VERSION, input])
}

export function dayTotal(analysis: DayAnalysis): number {
  return Math.round(analysis.costs.reduce((sum, item) => sum + item.amount, 0) * 100) / 100
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, max = 2000): value is string {
  return typeof value === 'string' && value.length <= max
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 12 && value.every((item) => text(item))
}

export function validAnalysisInput(value: unknown): value is DayAnalysisInput {
  if (!record(value)) return false
  if (
    !text(value.tripId, 120) ||
    !value.tripId ||
    !text(value.tripName, 300) ||
    !text(value.country, 300) ||
    !text(value.date, 10) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.date) ||
    value.currency !== 'RUB' ||
    !Array.isArray(value.events) ||
    value.events.length > 40
  )
    return false
  const date = new Date(`${value.date}T12:00:00Z`)
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.date)
    return false
  const ids = new Set<string>()
  return value.events.every((event: unknown) => {
    if (!record(event) || !text(event.id, 120) || !event.id || ids.has(event.id)) return false
    ids.add(event.id)
    if (
      !['title', 'place', 'description', 'category', 'address', 'placeDescription'].every((key) =>
        text(event[key]),
      )
    )
      return false
    if (
      !text(event.start, 5) ||
      !text(event.end, 5) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.start) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.end)
    )
      return false
    if (event.coordinates !== undefined) {
      const point = event.coordinates
      if (
        !record(point) ||
        typeof point.latitude !== 'number' ||
        typeof point.longitude !== 'number' ||
        !Number.isFinite(point.latitude) ||
        !Number.isFinite(point.longitude) ||
        Math.abs(point.latitude) > 90 ||
        Math.abs(point.longitude) > 180
      )
        return false
    }
    return true
  })
}

export function validDayAnalysis(value: unknown): value is DayAnalysis {
  if (!record(value) || !text(value.summary) || !value.summary.trim()) return false
  if (!['relaxed', 'balanced', 'busy'].includes(String(value.pace))) return false
  if (!strings(value.recommendations) || !strings(value.assumptions)) return false
  if (!Array.isArray(value.costs) || value.costs.length > 40) return false
  return value.costs.every(
    (item: unknown) =>
      record(item) &&
      text(item.eventId, 120) &&
      typeof item.amount === 'number' &&
      Number.isFinite(item.amount) &&
      item.amount >= 0 &&
      item.amount <= 100_000_000 &&
      text(item.note),
  )
}

export function analysisMatchesInput(result: DayAnalysis, input: DayAnalysisInput): boolean {
  const ids = new Set(result.costs.map((item) => item.eventId))
  return (
    ids.size === result.costs.length &&
    result.costs.length === input.events.length &&
    input.events.every((event) => ids.has(event.id))
  )
}

export function emptyDayAnalysis(): DayAnalysis {
  return {
    summary: 'В этот день пока нет событий. Расходы по плану — 0 ₽.',
    pace: 'relaxed',
    recommendations: [],
    costs: [],
    assumptions: [
      'Учтены только события в плане. Проживание, питание и дорога без отдельных событий не включены.',
    ],
  }
}
