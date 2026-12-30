import { afterEach, describe, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import { analyzeWithCloudflare, handleAnalysis } from '../../server/ai'
import { validAnalysisInput } from '@/utils/dayAnalysis'
import type { DayAnalysis, DayAnalysisInput } from '@/types/analysis.types'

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
const report: DayAnalysis = {
  summary: 'Спокойный день',
  pace: 'relaxed',
  recommendations: [],
  assumptions: ['Оценка'],
  costs: [{ eventId: 'e1', amount: 1234, note: 'Входной билет' }],
}
const config = { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_AI_API_TOKEN: 'server-secret' }
const success = (value: unknown) =>
  new Response(JSON.stringify({ success: true, result: { response: value } }), { status: 200 })
afterEach(() => vi.restoreAllMocks())

describe('Cloudflare adapter', () => {
  it('keeps the token in the server request and requests structured JSON', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => success(report))
    expect(await analyzeWithCloudflare(input, config, fetcher)).toEqual(report)
    const [url, options] = fetcher.mock.calls[0]!
    expect(String(url)).toContain(`/accounts/${config.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/`)
    expect(options!.headers).toMatchObject({ Authorization: 'Bearer server-secret' })
    const body = JSON.parse(String(options!.body))
    expect(body.response_format.type).toBe('json_schema')
    expect(JSON.parse(body.messages[1].content)).toEqual(input)
    expect(JSON.stringify(await analyzeWithCloudflare(input, config, fetcher))).not.toContain(
      'server-secret',
    )
  })

  it('accepts JSON strings and rejects missing, duplicated or unknown events', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(success(JSON.stringify(report)))
    expect(await analyzeWithCloudflare(input, config, fetcher)).toEqual(report)
    for (const costs of [
      [],
      [report.costs[0], report.costs[0]],
      [{ ...report.costs[0], eventId: 'unknown' }],
    ]) {
      fetcher.mockResolvedValue(success({ ...report, costs }))
      await expect(analyzeWithCloudflare(input, config, fetcher)).rejects.toMatchObject({
        status: 502,
      })
    }
  })

  it('reports configuration, authorization, quota and timeout errors without exposing secrets', async () => {
    const fetcher = vi.fn<typeof fetch>()
    await expect(analyzeWithCloudflare(input, {}, fetcher)).rejects.toMatchObject({ status: 503 })
    expect(fetcher).not.toHaveBeenCalled()
    for (const status of [401, 403, 429, 500]) {
      fetcher.mockResolvedValue(new Response('provider-private-error', { status }))
      await expect(analyzeWithCloudflare(input, config, fetcher)).rejects.toThrow(/Cloudflare/)
      await expect(analyzeWithCloudflare(input, config, fetcher)).rejects.not.toThrow(
        /server-secret|provider-private-error/,
      )
    }
    fetcher.mockRejectedValue(new Error('timeout'))
    await expect(analyzeWithCloudflare(input, config, fetcher)).rejects.toMatchObject({
      status: 504,
    })
  })
})

describe('analysis HTTP endpoint', () => {
  it('validates method, origin, JSON, size and configuration and supports empty days', async () => {
    const server = createServer((req, res) => void handleAnalysis(req, res, {}))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('No server address')
    const url = `http://127.0.0.1:${address.port}/api/ai/day-analysis`
    const post = (body: string, origin?: string) =>
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) },
        body,
      })
    try {
      expect((await fetch(url)).status).toBe(405)
      expect((await post(JSON.stringify(input), 'https://other.example')).status).toBe(403)
      expect((await post(JSON.stringify(input), 'null')).status).toBe(403)
      const wrongType = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/jsonp' },
        body: JSON.stringify(input),
      })
      expect(wrongType.status).toBe(415)
      expect((await post('bad json')).status).toBe(400)
      expect((await post(JSON.stringify({ ...input, date: 'bad' }))).status).toBe(400)
      expect((await post('x'.repeat(70_000))).status).toBe(413)
      const missing = await post(JSON.stringify(input))
      expect(missing.status).toBe(503)
      expect(await missing.text()).toContain('CLOUDFLARE_AI_API_TOKEN')
      const empty = await post(JSON.stringify({ ...input, events: [] }))
      expect(empty.status).toBe(200)
      expect((await empty.json()).costs).toEqual([])
      expect(validAnalysisInput(input)).toBe(true)
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    }
  })
})
