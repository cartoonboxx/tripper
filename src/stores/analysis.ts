import { defineStore } from 'pinia'
import type { DayAnalysisInput, SavedDayAnalysis } from '@/types/analysis.types'
import { requestDayAnalysis } from '@/services/dayAnalysis'
import {
  ANALYSIS_VERSION,
  analysisFingerprint,
  analysisKey,
  emptyDayAnalysis,
  validDayAnalysis,
} from '@/utils/dayAnalysis'

const storageKey = `tripper:day-analysis:v${ANALYSIS_VERSION}`
const inFlight = new WeakMap<object, Map<string, { fingerprint: string; promise: Promise<void> }>>()

function readResults(): Record<string, SavedDayAnalysis> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) || '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(
      Object.entries(value).filter(
        ([, item]) =>
          item &&
          typeof item.fingerprint === 'string' &&
          typeof item.analyzedAt === 'string' &&
          Number.isFinite(Date.parse(item.analyzedAt)) &&
          validDayAnalysis(item.result),
      ),
    )
  } catch {
    return {}
  }
}

export const useAnalysisStore = defineStore('analysis', {
  state: () => ({
    results: readResults(),
    pending: {} as Record<string, boolean>,
    errors: {} as Record<string, string>,
    storageError: false,
  }),
  actions: {
    async analyzeDay(input: DayAnalysisInput): Promise<void> {
      const key = analysisKey(input)
      const fingerprint = analysisFingerprint(input)
      if (this.results[key]?.fingerprint === fingerprint) return
      let requests = inFlight.get(this)
      if (!requests) {
        requests = new Map()
        inFlight.set(this, requests)
      }
      const previous = requests.get(key)
      if (previous) {
        await previous.promise
        // A changed day queued during a request must be analyzed using the new input.
        if (previous.fingerprint !== fingerprint) return this.analyzeDay(input)
        return
      }
      this.pending[key] = true
      delete this.errors[key]
      const run = async () => {
        try {
          const result = input.events.length ? await requestDayAnalysis(input) : emptyDayAnalysis()
          this.results[key] = { fingerprint, result, analyzedAt: new Date().toISOString() }
          try {
            localStorage.setItem(storageKey, JSON.stringify(this.results))
            this.storageError = false
          } catch {
            this.storageError = true
          }
        } catch (error) {
          this.errors[key] = error instanceof Error ? error.message : 'Не удалось выполнить анализ.'
        } finally {
          delete this.pending[key]
        }
      }
      const promise = run()
      requests.set(key, { fingerprint, promise })
      try {
        await promise
      } finally {
        requests.delete(key)
      }
    },
    async analyzeDays(inputs: DayAnalysisInput[]) {
      const queue = [...inputs]
      const worker = async () => {
        while (queue.length) {
          const input = queue.shift()
          if (input) await this.analyzeDay(input)
        }
      }
      await Promise.all([worker(), worker()])
    },
  },
})
