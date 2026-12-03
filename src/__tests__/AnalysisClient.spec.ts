import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestDayAnalysis } from '@/services/dayAnalysis'
import type { DayAnalysisInput } from '@/types/analysis.types'

const input: DayAnalysisInput = {
  tripId: 'trip',
  tripName: 'Рим',
  country: 'Италия',
  date: '2027-05-01',
  currency: 'RUB',
  events: [
    {
      id: 'e1',
      title: 'Музей',
      start: '10:00',
      end: '11:00',
      place: '',
      description: '',
      category: '',
      address: '',
      placeDescription: '',
    },
  ],
}
const result = {
  summary: 'День в городе',
  pace: 'balanced',
  recommendations: [],
  assumptions: [],
  costs: [{ eventId: 'e1', amount: 1000, note: 'Оценка билета' }],
}
afterEach(() => vi.unstubAllGlobals())

describe('analysis client', () => {
  it('uses the same-origin API without sending a provider token', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(result)))
    vi.stubGlobal('fetch', fetcher)
    expect(await requestDayAnalysis(input)).toEqual(result)
    expect(fetcher).toHaveBeenCalledWith(
      '/api/ai/day-analysis',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  })

  it('rejects incomplete successful responses instead of caching a wrong total', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ ...result, costs: [] })))
    vi.stubGlobal('fetch', fetcher)
    await expect(requestDayAnalysis(input)).rejects.toThrow('неполный отчёт')
  })

  it('reports server, offline and non-JSON errors', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify({ error: 'Достигнут лимит' }), { status: 429 }),
      )
    vi.stubGlobal('fetch', fetcher)
    await expect(requestDayAnalysis(input)).rejects.toThrow('Достигнут лимит')
    fetcher.mockRejectedValueOnce(new Error('offline'))
    await expect(requestDayAnalysis(input)).rejects.toThrow('Проверьте соединение')
    fetcher.mockResolvedValueOnce(new Response('<html>proxy error</html>', { status: 502 }))
    await expect(requestDayAnalysis(input)).rejects.toThrow('недоступен')
  })
})
