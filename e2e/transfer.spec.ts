import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { mockChecklistsApi } from './fixtures/checklists-api'

test('downloads JSON and imports the selected file after confirmation', async ({ page }) => {
  await mockChecklistsApi(page)
  const file = {
    format: 'tripper',
    version: 1,
    trips: [],
    places: [],
    categories: [],
    events: [],
    expenses: [],
    checklists: [{ title: 'Аптечка', items: [], tripId: null }],
  }
  let uploaded: unknown
  await page.route('**/api/v1/transfer', async (route) => {
    const request = route.request()
    const headers = {
      'Access-Control-Allow-Origin': request.headers().origin || 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (request.method() === 'POST') {
      uploaded = request.postDataJSON()
      return route.fulfill({ headers, json: { data: { trips: 0, places: 0, checklists: 1 } } })
    }
    return route.fulfill({ headers, json: { data: file } })
  })
  await page.goto('/dashboard/settings')
  const download = page.waitForEvent('download')
  await page.getByText('Скачать JSON').click()
  const buffer = await readFile(await (await download).path())
  expect(JSON.parse(buffer.toString())).toEqual(file)
  const input = page.getByLabel('Файл JSON')
  const submit = page.getByText('Импортировать JSON')
  await input.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  })
  await submit.click()
  await expect(page.getByText(/Некорректный JSON/)).toBeVisible()
  await input.setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer })
  expect(uploaded).toBeUndefined()
  await submit.click()
  await expect(page.getByText(/Импорт завершён/)).toBeVisible()
  expect(uploaded).toEqual(file)
  await expect(submit).toBeDisabled()
})
