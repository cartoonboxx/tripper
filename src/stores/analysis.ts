import { defineStore } from 'pinia'
import apiModule, { ApiError, type ApiResponse } from '@/api/apiModule'
import { useTravelStore } from './travel'
import { analysisKey, analysisFingerprint } from '@/utils/dayAnalysis'
import type { ApiDayCost } from '@/types/travelApi.types'
import type { SavedDayAnalysis, DayAnalysisInput } from '@/types/analysis.types'

export const useAnalysisStore = defineStore('analysis', {
  state: () => ({
    results: {} as Record<string, SavedDayAnalysis>,
    pending: {} as Record<string, boolean>,
    errors: {} as Record<string, string>,
  }),
  actions: {
    async loadDay(input: DayAnalysisInput, calculate = false): Promise<void> {
      const key = analysisKey(input)
      if (this.pending[key]) return
      const userId = useTravelStore().userId
      this.pending[key] = true
      this.errors[key] = ''
      const path = `trips/${encodeURIComponent(input.tripId)}/days/${input.date}/cost-estimate`

      try {
        let response: ApiResponse<ApiDayCost>
        if (calculate) {
          response = await apiModule.post<ApiResponse<ApiDayCost>>(path, undefined, {
            notify: false,
            timeout: 90000,
          })
        } else {
          response = await apiModule.get<ApiResponse<ApiDayCost>>(path, { notify: false })
        }
        if (useTravelStore().userId !== userId) return

        this.results[key] = {
          fingerprint: response.data.isCurrent ? analysisFingerprint(input) : '',
          analyzedAt: response.data.calculatedAt,
          result: {
            summary: '',
            pace: 'balanced',
            recommendations: [],
            assumptions: [],
            costs: response.data.costs.map((cost) => ({
              eventId: cost.eventId,
              amount: Number(cost.amount),
              note: '',
            })),
          },
        }
      } catch (error) {
        if (useTravelStore().userId !== userId) return
        if (!calculate && error instanceof ApiError && error.status === 404) {
          delete this.results[key]
          return
        }
        this.errors[key] =
          error instanceof Error ? error.message : 'Не удалось рассчитать стоимость.'
      } finally {
        this.pending[key] = false
      }
    },
  },
})
