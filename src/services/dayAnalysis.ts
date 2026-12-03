import type { DayAnalysis, DayAnalysisInput } from '@/types/analysis.types'
import { ANALYSIS_ENDPOINT, analysisMatchesInput, validDayAnalysis } from '@/utils/dayAnalysis'

export async function requestDayAnalysis(input: DayAnalysisInput): Promise<DayAnalysis> {
  let response: Response
  try {
    response = await fetch(ANALYSIS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(65_000),
    })
  } catch {
    throw new Error('Не удалось связаться с ИИ. Проверьте соединение и попробуйте ещё раз.')
  }
  let data: unknown
  try {
    data = await response.json()
  } catch {
    throw new Error('Сервис анализа недоступен. Попробуйте позже.')
  }
  if (!response.ok) {
    const message = data && typeof data === 'object' && 'error' in data ? data.error : undefined
    throw new Error(typeof message === 'string' ? message : 'Не удалось проанализировать день.')
  }
  if (!validDayAnalysis(data) || !analysisMatchesInput(data, input)) {
    throw new Error('ИИ вернул неполный отчёт. Попробуйте ещё раз.')
  }
  return data
}
