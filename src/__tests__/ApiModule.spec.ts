import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, createApiModule } from '@/api/apiModule'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const csrf = () => json({ data: { token: 'csrf-token' } })
const client = (fetch: typeof globalThis.fetch) =>
  createApiModule({ baseURL: 'https://api.example.test/api/v1/', fetch })

afterEach(() => vi.restoreAllMocks())

describe('API transport', () => {
  it('keeps response envelopes, encodes query params and sends cookies', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(json({ data: [{ id: 'trip' }], meta: { total: 1 } }))
    const result = await client(fetch).get('/trips', {
      params: {
        search: 'Море & горы',
        archived: false,
        page: 2,
        tags: ['a', 'b'],
        skip: undefined,
      },
    })
    const [url, options] = fetch.mock.calls[0]!
    const parsed = new URL(String(url))
    expect(parsed.pathname).toBe('/api/v1/trips')
    expect(parsed.searchParams.get('search')).toBe('Море & горы')
    expect(parsed.searchParams.getAll('tags')).toEqual(['a', 'b'])
    expect(parsed.searchParams.has('skip')).toBe(false)
    expect(options?.credentials).toBe('include')
    expect(result).toEqual({ data: [{ id: 'trip' }], meta: { total: 1 } })
  })

  it('shares the initial CSRF fetch across parallel writes', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async (url) =>
        String(url).endsWith('/auth/csrf') ? csrf() : json({ data: {} }),
      )
    const api = client(fetch)
    await Promise.all([
      api.post('/trips', { name: 'Поездка' }),
      api.patch('/users/me', { name: 'Имя' }),
    ])
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/auth/csrf'))).toHaveLength(1)
    const [, options] = fetch.mock.calls.find(([url]) => String(url).endsWith('/trips'))!
    expect(new Headers(options?.headers).get('X-CSRF-Token')).toBe('csrf-token')
    expect(new Headers(options?.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(String(options?.body))).toEqual({ name: 'Поездка' })
  })

  it('refreshes CSRF once for an explicit guard rejection', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(json({ message: 'CSRF-токен отсутствует или недействителен' }, 403))
      .mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    await expect(client(fetch).delete('/trips/id')).resolves.toBeUndefined()
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('never retries other errors and preserves structured error details', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(
        json(
          { error: { code: 'FORBIDDEN', message: 'Нет доступа', requestId: 'request-id' } },
          403,
        ),
      )
    await expect(client(fetch).post('/trips')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      code: 'FORBIDDEN',
      message: 'Нет доступа',
      requestId: 'request-id',
    })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('handles empty success, text and downloads', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response('hello'))
      .mockResolvedValueOnce(new Response('file'))
    const api = client(fetch)
    await expect(api.delete('/trips/id', { csrf: false })).resolves.toBeUndefined()
    await expect(api.get('/export', { responseType: 'text' })).resolves.toBe('hello')
    const file = await api.get<Blob>('/download', { responseType: 'blob' })
    expect(await file.text()).toBe('file')
  })

  it('does not serialize FormData or set its multipart boundary', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(json({ data: { id: 'photo' } }))
    const body = new FormData()
    body.append('file', new Blob(['image']), 'photo.jpg')
    await client(fetch).post('/media', body)
    const options = fetch.mock.calls[1]![1]!
    expect(options.body).toBe(body)
    expect(new Headers(options.headers).has('Content-Type')).toBe(false)
  })

  it('clears the cached CSRF token after login rotates the cookie', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async (url) =>
        String(url).endsWith('/auth/csrf') ? csrf() : json({ data: {} }),
      )
    const api = client(fetch)
    await api.post('/auth/login', { email: 'user@example.test', password: 'password' })
    await api.patch('/users/me', { name: 'Новое имя' })
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/auth/csrf'))).toHaveLength(2)
  })

  it('normalizes network errors and invalid JSON', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response('<html>proxy</html>'))
    const api = client(fetch)
    await expect(api.get('/trips')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
    await expect(api.get('/trips')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('cancels a request while CSRF is loading without cancelling other callers', async () => {
    let complete!: (response: Response) => void
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            complete = resolve
          }),
      )
      .mockResolvedValue(json({ data: {} }))
    const api = client(fetch)
    const controller = new AbortController()
    const cancelled = api.post('/trips', {}, { signal: controller.signal })
    const other = api.patch('/users/me', {})
    controller.abort()
    await expect(cancelled).rejects.toMatchObject({ code: 'ABORTED' })
    complete(csrf())
    await expect(other).resolves.toEqual({ data: {} })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('times out a pending request', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), {
            once: true,
          })
        }),
    )
    await expect(client(fetch).get('/trips', { timeout: 10 })).rejects.toMatchObject({
      code: 'TIMEOUT',
    })
  })

  it('reports final errors once and allows silent requests and cancellation', async () => {
    const onError = vi.fn<(error: ApiError) => void>()
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async () => json({ message: 'Нет доступа' }, 403))
    const api = createApiModule({ baseURL: 'https://api.example.test/api/v1', fetch, onError })
    await expect(api.get('/trips')).rejects.toMatchObject({ status: 403 })
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0]![0]).toBeInstanceOf(ApiError)
    await expect(api.get('/trips', { notify: false })).rejects.toMatchObject({ status: 403 })
    const controller = new AbortController()
    controller.abort()
    await expect(api.get('/trips', { signal: controller.signal })).rejects.toMatchObject({
      code: 'ABORTED',
    })
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('rejects external URLs before sending credentials', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
    for (const path of ['https://elsewhere.test', '//elsewhere.test', '../users']) {
      await expect(client(fetch).get(path)).rejects.toBeInstanceOf(ApiError)
    }
    expect(fetch).not.toHaveBeenCalled()
  })
})
