import { expect, test } from '@playwright/test'
import { mockChecklistsApi } from './fixtures/checklists-api'
import { readFile } from 'node:fs/promises'

for (const width of [1440, 375, 320]) {
  test(`API docs search, models and downloads work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const errors: string[] = []
    const apiRequests: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await mockChecklistsApi(page)
    await page.goto('/dashboard/api-docs')
    await expect(
      page.getByRole('heading', { name: 'API & модель данных', exact: true }),
    ).toBeVisible()
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/v1')) apiRequests.push(request.url())
    })
    await expect(page.getByText('Проект контракта', { exact: true })).toBeVisible()
    await expect(page).toHaveTitle('API и модель данных — Tripper')
    await expect(page.locator('body')).not.toContainText('undefined')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('button', { name: /^API 52$/ }).click()
    await page.getByRole('button', { name: /^\/trips / }).click()
    const tripPaths = page.locator('details > summary code')
    expect(await tripPaths.allTextContents()).toContain('/trips')
    expect(
      (await tripPaths.allTextContents()).every(
        (path) => path === '/trips' || path.startsWith('/trips/'),
      ),
    ).toBe(true)
    await page.getByLabel('Поиск по API', { exact: true }).fill('missing-route')
    await expect(page.getByRole('heading', { name: 'Маршруты не найдены' })).toBeVisible()
    await page.getByRole('button', { name: /^\/checklists / }).click()
    await expect(page.getByLabel('Поиск по API', { exact: true })).toHaveValue('')
    expect(await tripPaths.allTextContents()).toContain('/checklists')
    expect(
      (await tripPaths.allTextContents()).every(
        (path) => path === '/checklists' || path.startsWith('/checklists/'),
      ),
    ).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('button', { name: /^Все 52$/ }).click()
    await page.getByLabel('Поиск по API', { exact: true }).fill('/media')
    const upload = page
      .locator('details')
      .filter({ has: page.locator('summary code').getByText('/media', { exact: true }) })
    await upload.locator('summary').first().click()
    await expect(upload.getByRole('heading', { name: 'Ответ · 201' })).toBeVisible()
    await expect(
      upload.getByRole('heading', { name: 'Запрос · multipart/form-data' }),
    ).toBeVisible()
    await page.getByLabel('Поиск по API', { exact: true }).fill('/events')
    await page.getByLabel('HTTP-метод', { exact: true }).selectOption('POST')
    const endpoint = page.locator('details').filter({
      has: page.locator('summary code').getByText('/trips/{tripId}/events', { exact: true }),
    })
    await endpoint.locator('summary').first().click()
    await expect(endpoint.getByText('Организатор', { exact: true })).toBeVisible()
    await expect(endpoint.getByRole('heading', { name: 'Пример запроса' })).toBeVisible()
    await expect(endpoint.getByRole('heading', { name: 'Ответ · 201' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByLabel('Поиск по API', { exact: true }).fill('no-such-api')
    await expect(page.getByRole('heading', { name: 'Маршруты не найдены' })).toBeVisible()
    await page.getByRole('button', { name: 'Сбросить фильтры', exact: true }).click()
    await expect(page.getByLabel('HTTP-метод', { exact: true })).toHaveValue('')
    await page.getByRole('button', { name: /^Таблицы ORM 13$/ }).click()
    await page.getByLabel('Поиск по таблицам', { exact: true }).fill('plan_events')
    await page.locator('summary').filter({ hasText: 'plan_events' }).click()
    await expect(page.getByRole('cell', { name: 'photo', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'start_time', exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const openApiDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: 'OpenAPI JSON', exact: true }).click()
    const openApi = await openApiDownload
    const spec = JSON.parse(await readFile((await openApi.path())!, 'utf8'))
    expect(openApi.suggestedFilename()).toBe('tripper-openapi.json')
    expect(spec.openapi).toBe('3.1.0')
    expect(spec.paths['/auth/registration'].post).toBeDefined()
    expect(spec.components.schemas.EventCreate.properties.category).toBeUndefined()
    expect(spec.components.schemas.EventCreate.properties.photo.type).toBe('string')
    expect(spec.components.schemas.Trip.properties.archived.type).toBe('boolean')
    expect(spec.paths['/media'].post.responses['201']).toBeDefined()
    expect(spec.components.schemas.PhotoUploadResponse.properties.data.properties).toEqual({
      photo: { type: 'string', minLength: 1 },
    })
    expect(spec['x-current-backend'].routes).toContainEqual(
      expect.objectContaining({ method: 'POST', path: '/media', status: 201 }),
    )
    expect(spec.paths['/trips/{tripId}/days/{day}/cost-estimate'].post).toBeDefined()
    const sqlDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Схема SQL', exact: true }).click()
    const sql = await sqlDownload
    expect(await readFile((await sql.path())!, 'utf8')).toContain('CREATE TABLE plan_events')
    expect(sql.suggestedFilename()).toBe('tripper-schema.sql')
    expect(errors).toEqual([])
    expect(apiRequests).toEqual([])
  })
}
