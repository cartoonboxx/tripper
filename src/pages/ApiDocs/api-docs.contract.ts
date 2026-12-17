import { dtoSchemas, endpoints, tables } from './api-docs.data'
import { currentRoutes } from './api-docs.runtime'
import type { ApiEndpoint, OrmTable } from './ApiDocs.types'

export function tableSql(table: OrmTable): string {
  const columns = table.fields.map((field) =>
    `  ${field.name} ${field.type} ${field.constraint}`.trimEnd(),
  )
  return [
    `CREATE TABLE ${table.name} (\n${[...columns, ...table.constraints.map((constraint) => `  ${constraint}`)].join(',\n')}\n);`,
    ...table.indexes,
  ].join('\n')
}

export const sqlSchema = [
  '-- Tripper: PostgreSQL schema matching the current TypeORM entities.',
  '-- Schema export for an empty database, not an upgrade migration.',
  '-- Ownership, membership and cross-record business rules still require service validation.',
  'BEGIN;',
  'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";',
  ...tables.map(tableSql),
  'COMMIT;',
].join('\n\n')

export function endpointParameters(endpoint: ApiEndpoint) {
  const path = [...endpoint.path.matchAll(/\{(\w+)\}/g)].map((match) => {
    const name = match[1]!
    const schema =
      name === 'day'
        ? { type: 'string', format: 'date' }
        : name === 'token'
          ? { type: 'string', description: 'Секретный токен приглашения' }
          : { type: 'string', format: 'uuid' }
    return {
      name,
      in: 'path',
      required: true,
      description:
        name === 'day' ? 'Календарный день поездки без часового пояса' : `Параметр ${name}`,
      schema,
    }
  })
  return [...path, ...(endpoint.query || [])]
}

export function buildOpenApi() {
  const paths: Record<string, Record<string, unknown>> = {}
  for (const endpoint of endpoints) {
    const ref = (schema: string) => ({ $ref: `#/components/schemas/${schema}` })
    const responses: Record<string, unknown> = {
      [endpoint.status]: {
        description:
          endpoint.status === 204 ? 'Операция выполнена, тело отсутствует' : 'Успешный ответ',
        ...(endpoint.responseSchema
          ? {
              content: {
                'application/json': {
                  schema: ref(endpoint.responseSchema),
                  example: endpoint.response,
                },
              },
            }
          : {}),
      },
    }
    for (const [code, description] of Object.entries({
      400: 'Некорректный JSON, курсор или параметры',
      401: 'Требуется вход или учётные данные неверны',
      403: 'Нет прав или CSRF-токен неверен',
      404: 'Ресурс не найден или недоступен',
      409: 'Конфликт состояния или дубликат',
      422: 'Ошибка проверки полей',
      429: 'Слишком много запросов',
      500: 'Внутренняя ошибка',
    })) {
      responses[code] = {
        description,
        content: { 'application/json': { schema: ref('ApiError') } },
      }
    }
    const parameters: unknown[] = endpointParameters(endpoint)
    if (!['GET'].includes(endpoint.method)) {
      parameters.push({
        name: 'X-CSRF-Token',
        in: 'header',
        required: true,
        description: 'Токен из GET /auth/csrf; также нужен для login и registration',
        schema: { type: 'string' },
      })
    }
    const operation = {
      operationId: endpoint.id,
      'x-implementation': 'planned',
      tags: [endpoint.group],
      summary: endpoint.summary,
      description: `${endpoint.description}\nДоступ: ${endpoint.access}.`,
      ...(endpoint.public ? { security: [] } : {}),
      parameters,
      ...(endpoint.requestSchema
        ? {
            requestBody: {
              required: true,
              content: {
                [endpoint.requestContentType || 'application/json']: {
                  schema: ref(endpoint.requestSchema),
                  ...(endpoint.requestContentType === 'multipart/form-data'
                    ? {}
                    : { example: endpoint.request }),
                },
              },
            },
          }
        : {}),
      responses,
    }
    paths[endpoint.path] ||= {}
    paths[endpoint.path]![endpoint.method.toLowerCase()] = operation
  }
  return {
    openapi: '3.1.0',
    'x-current-backend': { basePath: '/api/v1', routes: currentRoutes },
    info: {
      title: 'Tripper API — проект контракта',
      version: '0.3.0-draft',
      description:
        'HTTP-контракт на основе TypeORM Entity PostgreSQL. Авторизация, профиль, маршруты поездок и приглашения реализованы. Доступны места, категории, чек-листы и загрузка фотографий. Фактические маршруты перечислены в x-current-backend. SQL-экспорт отражает текущие модели.',
    },
    servers: [{ url: '/api/v1', description: 'Базовый путь NestJS API' }],
    tags: [...new Set(endpoints.map((endpoint) => endpoint.group))].map((name) => ({ name })),
    security: [{ sessionCookie: [] }],
    paths,
    components: {
      securitySchemes: {
        sessionCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'tripper_session',
          description: 'HttpOnly; Secure; SameSite=Lax; токен серверной сессии',
        },
      },
      schemas: dtoSchemas,
    },
  }
}

export const errorExample = {
  error: {
    code: 'VALIDATION_ERROR',
    message: 'Проверьте поля запроса.',
    fields: { endTime: 'Окончание должно быть позже начала.' },
    requestId: 'req_01_example',
  },
}
