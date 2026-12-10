import type { ApiError } from './apiModule'

export interface ApiResponse<T> {
  data: T
  meta?: Record<string, unknown>
}

export interface ApiRequestOptions {
  params?: Record<
    string,
    string | number | boolean | null | undefined | readonly (string | number | boolean)[]
  >
  headers?: HeadersInit
  signal?: AbortSignal
  timeout?: number
  csrf?: boolean
  notify?: boolean
  responseType?: 'json' | 'text' | 'blob'
}

export interface ApiClientOptions {
  baseURL?: string
  timeout?: number
  onError?: (error: ApiError) => void
  fetch?: typeof globalThis.fetch
}
