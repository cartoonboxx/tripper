import { describe, expect, it } from 'vitest'
import { buildOpenApi, sqlSchema } from '@/pages/ApiDocs/api-docs.contract'
import { dtoSchemas, endpoints, tables } from '@/pages/ApiDocs/api-docs.data'
import { currentRoutes } from '@/pages/ApiDocs/api-docs.runtime'
import { entityColumnsFromSource, routesFromSource } from './api-docs.sources'

function references(value: unknown): string[] {
  if (!value || typeof value !== 'object') return []
  const record = value as Record<string, unknown>
  return [
    ...(typeof record.$ref === 'string' ? [record.$ref] : []),
    ...Object.values(record).flatMap(references),
  ]
}

type Schema = {
  $ref?: string
  anyOf?: Schema[]
  type?: string | string[]
  properties?: Record<string, Schema>
  required?: string[]
  additionalProperties?: boolean
  items?: Schema
  enum?: unknown[]
  const?: unknown
  pattern?: string
  minLength?: number
  maxLength?: number
}
function validate(value: unknown, schema: Schema): boolean {
  if (schema.$ref) return validate(value, dtoSchemas[schema.$ref.split('/').pop()!] as Schema)
  if (schema.anyOf) return schema.anyOf.some((part) => validate(value, part))
  if ('const' in schema && value !== schema.const) return false
  if (schema.enum && !schema.enum.includes(value)) return false
  if (Array.isArray(schema.type))
    return schema.type.some((type) => validate(value, { ...schema, type }))
  if (schema.type === 'null') return value === null
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false
    const record = value as Record<string, unknown>
    return (
      (schema.required || []).every((key) => key in record) &&
      Object.entries(record).every(([key, item]) =>
        schema.properties?.[key]
          ? validate(item, schema.properties[key])
          : schema.additionalProperties !== false,
      )
    )
  }
  if (schema.type === 'array')
    return Array.isArray(value) && value.every((item) => validate(item, schema.items!))
  if (schema.type === 'string')
    return (
      typeof value === 'string' &&
      (!schema.pattern || new RegExp(schema.pattern).test(value)) &&
      value.length >= (schema.minLength || 0) &&
      value.length <= (schema.maxLength ?? Infinity)
    )
  if (schema.type === 'integer') return typeof value === 'number' && Number.isInteger(value)
  if (schema.type === 'number') return typeof value === 'number'
  if (schema.type === 'boolean') return typeof value === 'boolean'
  return true
}

describe('API documentation and current Entity schema', () => {
  it('exports a self-contained proposed OpenAPI contract', () => {
    const spec = buildOpenApi()
    expect(spec.openapi).toBe('3.1.0')
    expect(spec.info.description).toContain('маршруты поездок и приглашения реализованы')
    expect(spec.paths['/auth/registration']?.post).toMatchObject({ security: [] })
    expect(spec.paths['/media']?.post).toMatchObject({
      responses: {
        '201': {
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/PhotoUploadResponse' } },
          },
        },
      },
      requestBody: {
        content: {
          'multipart/form-data': { schema: { $ref: '#/components/schemas/PhotoUpload' } },
        },
      },
    })
    expect(spec['x-current-backend'].routes).toEqual(currentRoutes)
    expect(spec.paths['/trips/{tripId}/events']?.post).toMatchObject({
      requestBody: {
        content: { 'application/json': { schema: { $ref: '#/components/schemas/EventCreate' } } },
      },
    })
    const operations = Object.entries(spec.paths).flatMap(([path, methods]) =>
      Object.values(methods).map((operation) => ({
        path,
        ...(operation as {
          operationId: string
          parameters: { in: string; name: string; required?: boolean }[]
        }),
      })),
    )
    expect(new Set(operations.map((operation) => operation.operationId)).size).toBe(
      operations.length,
    )
    for (const operation of operations)
      for (const match of operation.path.matchAll(/\{(\w+)\}/g)) {
        expect(operation.parameters).toContainEqual(
          expect.objectContaining({ in: 'path', name: match[1], required: true }),
        )
      }
    for (const ref of references(spec))
      expect(dtoSchemas).toHaveProperty(ref.replace('#/components/schemas/', ''))
  })

  it('matches every documented table and column to the actual Entity source', () => {
    const documented = tables
      .map((table) => ({
        name: table.name,
        model: table.model,
        columns: table.fields.map((field) => field.name).sort(),
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
    expect(documented).toEqual(entityColumnsFromSource())
  })

  it('matches actual controller paths and statuses without confusing them with planned API', () => {
    const documented = currentRoutes
      .map(({ method, path, status, source, handler }) => ({
        method,
        path,
        status,
        source,
        handler,
      }))
      .sort((a, b) => `${a.method} ${a.path}`.localeCompare(`${b.method} ${b.path}`))
    expect(documented).toEqual(routesFromSource())
    expect(
      currentRoutes.find((route) => route.method === 'POST' && route.path === '/media')?.status,
    ).toBe(201)
  })

  it('names API groups after the first path segment', () => {
    expect(
      endpoints.every((endpoint) => endpoint.group === `/${endpoint.path.split('/')[1]}`),
    ).toBe(true)
    expect(buildOpenApi().tags.map((tag) => tag.name)).toEqual(
      expect.arrayContaining(['/auth', '/users', '/trips', '/checklists', '/media']),
    )
  })

  it('keeps every request and response example consistent with its JSON schema', () => {
    const invalidExamples: string[] = []
    for (const endpoint of endpoints) {
      if (
        endpoint.requestSchema &&
        !validate(endpoint.request, dtoSchemas[endpoint.requestSchema] as Schema)
      )
        invalidExamples.push(`${endpoint.id} request`)
      if (
        endpoint.responseSchema &&
        !validate(endpoint.response, dtoSchemas[endpoint.responseSchema] as Schema)
      )
        invalidExamples.push(`${endpoint.id} response`)
    }
    expect(invalidExamples).toEqual([])
  })

  it('documents one photo, calendar times and persisted archive state', () => {
    for (const name of ['trips', 'places', 'plan_events']) {
      const fields = tables.find((table) => table.name === name)!.fields
      expect(fields.find((field) => field.name === 'photo')).toMatchObject({
        type: 'text',
        constraint: "NOT NULL DEFAULT ''",
      })
      expect(fields.some((field) => field.name === 'photos' || field.name.includes('media'))).toBe(
        false,
      )
    }
    const fields = tables
      .find((table) => table.name === 'plan_events')!
      .fields.map((field) => field.name)
    expect(fields).toEqual(
      expect.arrayContaining(['start_date', 'start_time', 'end_date', 'end_time']),
    )
    expect(fields).not.toContain('category_id')
    const trip = dtoSchemas.Trip!.properties as Record<string, unknown>
    expect(Object.keys(trip)).not.toEqual(expect.arrayContaining(['status']))
    for (const key of ['status', 'timeZone', 'createdAt', 'updatedAt'])
      expect(trip).not.toHaveProperty(key)
    expect(trip).toHaveProperty('archived')
    expect(dtoSchemas.User!.properties).toHaveProperty('avatarColor')
    expect(dtoSchemas.EventCreate!.properties).not.toHaveProperty('category')
  })

  it('exports all 13 tables in dependency order with current deletion and uniqueness rules', () => {
    expect(tables).toHaveLength(13)
    const names = new Set(tables.map((table) => table.name))
    const created = new Set<string>()
    for (const table of tables) {
      expect(table.fields.map((field) => field.name)).not.toContain('created_at')
      expect(table.fields.map((field) => field.name)).not.toContain('updated_at')
      const targets = [
        ...table.fields.map((field) => field.constraint),
        ...table.constraints,
      ].flatMap((constraint) =>
        [...constraint.matchAll(/REFERENCES (\w+)\(/g)].map((match) => match[1]!),
      )
      for (const target of targets) {
        expect(names.has(target)).toBe(true)
        expect(created.has(target)).toBe(true)
      }
      created.add(table.name)
    }
    expect(names.has('media')).toBe(false)
    expect(sqlSchema).toContain('FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE SET NULL')
    expect(sqlSchema).toContain('FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE')
    expect(sqlSchema).toContain('DEFERRABLE INITIALLY DEFERRED')
    expect(sqlSchema).toContain('REFERENCES categories(id, domain) ON DELETE RESTRICT')
    expect(sqlSchema).toContain('CREATE TABLE event_cost_estimates')
    expect(sqlSchema).toContain('CHECK ("amount" >= 0)')
  })
  it('implements every documented trip and invitation route', () => {
    const normalize = (path: string) => path.replace(/\{[^}]+\}|:[^/]+/g, ':id')
    const actual = new Set(currentRoutes.map((route) => `${route.method} ${normalize(route.path)}`))
    for (const endpoint of endpoints.filter((endpoint) =>
      ['/trips', '/invitations'].includes(endpoint.group),
    )) {
      expect(actual.has(`${endpoint.method} ${normalize(endpoint.path)}`)).toBe(true)
    }
  })
})
