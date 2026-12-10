import { useUtilsStore } from '@/stores/utils'
import type { ApiClientOptions, ApiRequestOptions } from './apiModule.types'
export type { ApiResponse, ApiRequestOptions } from './apiModule.types'

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status = 0,
    public readonly code = 'NETWORK_ERROR',
    public readonly details: unknown = undefined,
    public readonly requestId?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function serverError(status: number, body: unknown): ApiError {
  const payload = record(body)
  const error = record(payload.error)
  const message = error.message ?? payload.message ?? payload.error
  return new ApiError(
    typeof message === 'string'
      ? message
      : Array.isArray(message)
        ? message.join('\n')
        : `Ошибка запроса (${status})`,
    status,
    typeof error.code === 'string' ? error.code : `HTTP_${status}`,
    body,
    typeof error.requestId === 'string' ? error.requestId : undefined,
  )
}

function waitFor<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason)
    if (signal.aborted) return abort()
    signal.addEventListener('abort', abort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
  })
}

export function createApiModule(config: ApiClientOptions = {}) {
  const baseURL = (
    config.baseURL ??
    import.meta.env.VITE_API_BASE_URL ??
    'http://localhost:8000/api/v1'
  ).replace(/\/+$/, '')
  const transport: typeof fetch = (...args) => (config.fetch ?? globalThis.fetch)(...args)
  let csrfToken = ''
  let csrfPending: Promise<string> | undefined

  function urlFor(path: string, params?: ApiRequestOptions['params']) {
    if (
      /^[a-z][a-z\d+.-]*:|^\/\/|[?#]/i.test(path) ||
      path.split('/').some((part) => decodeURIComponent(part) === '..')
    ) {
      throw new ApiError('Используйте относительный путь API и опцию params.', 0, 'INVALID_PATH')
    }
    const url = new URL(`${baseURL}/${path.replace(/^\/+/, '')}`, window.location.origin)
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value === null || value === undefined) continue
      for (const item of Array.isArray(value) ? value : [value])
        url.searchParams.append(key, String(item))
    }
    return url
  }

  async function getCsrf(): Promise<string> {
    if (csrfToken) return csrfToken
    if (!csrfPending) {
      csrfPending = (async () => {
        const response = await transport(urlFor('/auth/csrf'), {
          credentials: 'include',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(config.timeout ?? 15000),
          cache: 'no-store',
        })
        let body: unknown
        try {
          body = await response.json()
        } catch {
          if (!response.ok) throw serverError(response.status, undefined)
          throw new ApiError('Сервер не вернул CSRF-токен.', response.status, 'INVALID_RESPONSE')
        }
        if (!response.ok) throw serverError(response.status, body)
        const token = record(record(body).data).token
        if (typeof token !== 'string' || !token)
          throw new ApiError(
            'Сервер не вернул CSRF-токен.',
            response.status,
            'INVALID_RESPONSE',
            body,
          )
        csrfToken = token
        return token
      })().finally(() => {
        csrfPending = undefined
      })
    }
    return csrfPending
  }

  async function request<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    const signal = AbortSignal.any([
      AbortSignal.timeout(options.timeout ?? config.timeout ?? 15000),
      ...(options.signal ? [options.signal] : []),
    ])
    try {
      const url = urlFor(path, options.params)
      const verb = method.toUpperCase()
      const needsCsrf = !['GET', 'HEAD', 'OPTIONS'].includes(verb) && options.csrf !== false
      const headers = new Headers(options.headers)
      if (!headers.has('Accept')) headers.set('Accept', 'application/json')
      const rawBody =
        body instanceof FormData ||
        body instanceof Blob ||
        body instanceof URLSearchParams ||
        typeof body === 'string'
      if (body !== undefined && !rawBody && !headers.has('Content-Type'))
        headers.set('Content-Type', 'application/json')
      const payload = body === undefined ? undefined : rawBody ? body : JSON.stringify(body)
      for (let attempt = 0; attempt < 2; attempt++) {
        if (needsCsrf) headers.set('X-CSRF-Token', await waitFor(getCsrf(), signal))
        signal.throwIfAborted()
        const response = await transport(url, {
          method: verb,
          headers,
          body: payload,
          credentials: 'include',
          signal,
          cache: 'no-store',
        })
        let data: unknown
        if (response.status !== 204 && response.status !== 205 && verb !== 'HEAD') {
          if (response.ok && options.responseType === 'blob') data = await response.blob()
          else {
            const text = await response.text()
            if (response.ok && options.responseType === 'text') data = text
            else if (text) {
              try {
                data = JSON.parse(text)
              } catch {
                if (response.ok)
                  throw new ApiError(
                    'Сервер вернул некорректный JSON.',
                    response.status,
                    'INVALID_RESPONSE',
                  )
                // HTML from a proxy must not be shown as an error message in the UI.
              }
            }
          }
        }
        if (!response.ok) {
          const error = serverError(response.status, data)
          // Retry only an explicit guard rejection; other writes are never retried.
          if (
            needsCsrf &&
            attempt === 0 &&
            response.status === 403 &&
            error.message === 'CSRF-токен отсутствует или недействителен'
          ) {
            csrfToken = ''
            continue
          }
          throw error
        }
        if (
          verb === 'POST' &&
          ['auth/login', 'auth/logout', 'auth/registration'].includes(
            path.replace(/^\/+|\/+$/g, ''),
          )
        )
          csrfToken = ''
        return data as T
      }
      throw new ApiError('Не удалось обновить CSRF-токен.', 403, 'CSRF_ERROR')
    } catch (error) {
      let apiError: ApiError
      if (error instanceof ApiError) apiError = error
      else if (
        signal.aborted ||
        (error instanceof DOMException && ['AbortError', 'TimeoutError'].includes(error.name))
      ) {
        const timedOut =
          record(signal.reason).name === 'TimeoutError' || record(error).name === 'TimeoutError'
        apiError = new ApiError(
          timedOut ? 'Сервер не ответил вовремя.' : 'Запрос отменён.',
          0,
          timedOut ? 'TIMEOUT' : 'ABORTED',
        )
      } else {
        apiError = new ApiError(
          'Не удалось связаться с сервером. Проверьте соединение.',
          0,
          'NETWORK_ERROR',
        )
      }
      if (options.notify !== false && apiError.code !== 'ABORTED') config.onError?.(apiError)
      throw apiError
    }
  }

  return {
    request,
    get: <T = unknown>(path: string, options?: ApiRequestOptions) =>
      request<T>('GET', path, undefined, options),
    post: <T = unknown>(path: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('POST', path, body, options),
    put: <T = unknown>(path: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('PUT', path, body, options),
    patch: <T = unknown>(path: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('PATCH', path, body, options),
    delete: <T = void>(path: string, options?: ApiRequestOptions) =>
      request<T>('DELETE', path, undefined, options),
    resetCsrf: () => {
      csrfToken = ''
    },
  }
}

export const apiModule = createApiModule({
  onError: (error) => useUtilsStore().notify(error.message, 'error'),
})
export default apiModule
