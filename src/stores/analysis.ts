import { defineStore } from 'pinia'
import type { SavedDayAnalysis } from '@/types/analysis.types'

export const useAnalysisStore = defineStore('analysis', {
  state: () => ({
    results: {} as Record<string, SavedDayAnalysis>,
    pending: {} as Record<string, boolean>,
    errors: {} as Record<string, string>,
  }),
})
