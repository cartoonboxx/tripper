export interface AnalysisEvent {
  id: string
  title: string
  start: string
  end: string
  endDay?: string
  place: string
  description: string
  category: string
  address: string
  placeDescription: string
  coordinates?: { latitude: number; longitude: number }
}

export interface DayAnalysisInput {
  tripId: string
  tripName: string
  country: string
  date: string
  currency: 'RUB'
  events: AnalysisEvent[]
}

export interface EventCostEstimate {
  eventId: string
  amount: number
  note: string
}

export interface DayAnalysis {
  summary: string
  pace: 'relaxed' | 'balanced' | 'busy'
  recommendations: string[]
  costs: EventCostEstimate[]
  assumptions: string[]
}

export interface SavedDayAnalysis {
  fingerprint: string
  analyzedAt: string
  result: DayAnalysis
}

export interface AnalysisDayRow {
  input: DayAnalysisInput
  number: number
  saved?: SavedDayAnalysis
  current: boolean
  pending: boolean
  error: string
}
