import { expect, test } from '@playwright/test'
import { Buffer } from 'node:buffer'

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=',
  'base64',
)

test('removes a participant and persists trip and event photos through the API', async ({
  page,
}) => {
  const trip = {
    id: 'trip',
    name: 'Рим',
    country: 'Италия',
    startDate: '2099-01-01',
    endDate: '2099-01-03',
    photo: '',
    notes: '',
    role: 'organizer',
  }
  let members = [
    {
      userId: 'viewer',
      tripId: 'trip',
      name: 'Гость',
      email: 'guest@example.test',
      role: 'viewer',
      avatarColor: '#eee',
    },
  ]
  let events: Record<string, unknown>[] = []
  let reject = true
  let uploads = 0
  await page.route('**/photos/*.png', (route) =>
    route.fulfill({ contentType: 'image/png', body: png }),
  )
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1/', '')
    const method = request.method()
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    }
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (path === 'auth/csrf') return route.fulfill({ json: { data: { token: 'csrf' } }, headers })
    if (path === 'users/me')
      return route.fulfill({
        json: {
          data: { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#eee' },
        },
        headers,
      })
    if (method === 'DELETE') {
      expect(path).toBe('trips/trip/members/viewer')
      if (reject)
        return route.fulfill({
          status: 500,
          json: { message: 'Не удалось удалить участника' },
          headers,
        })
      members = []
      return route.fulfill({ status: 204, headers })
    }
    if (path === 'media') {
      expect(request.headers()['content-type']).toContain('multipart/form-data; boundary=')
      uploads += 1
      return route.fulfill({
        status: 201,
        json: { data: { photo: `/photos/${uploads}.png` } },
        headers,
      })
    }
    if (method === 'PATCH') {
      Object.assign(trip, request.postDataJSON())
      return route.fulfill({ json: { data: trip }, headers })
    }
    if (method === 'POST') {
      const event = { ...request.postDataJSON(), id: 'event', tripId: 'trip' }
      events = [event]
      return route.fulfill({ status: 201, json: { data: event }, headers })
    }
    const data: Record<string, unknown[]> = {
      trips: [trip],
      'trips/trip/members': members,
      'trips/trip/events': events,
    }
    return route.fulfill({ json: { data: data[path] ?? [], meta: { nextCursor: null } }, headers })
  })
  await page.goto('/dashboard/trips/trip/participants')
  await page.locator('[class*="memberAction"]').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(dialog.getByText('Не удалось удалить участника', { exact: true })).toBeVisible()
  reject = false
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(page.getByText('guest@example.test', { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('guest@example.test', { exact: true })).toHaveCount(0)
  await page.goto('/dashboard/trips/trip/edit')
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'trip.png', mimeType: 'image/png', buffer: png })
  await expect(dialog.locator('img')).toHaveAttribute('src', 'http://localhost:8000/photos/1.png')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.reload()
  await page.goto('/dashboard/trips/trip/edit')
  await expect(dialog.locator('img')).toHaveAttribute('src', 'http://localhost:8000/photos/1.png')
  await dialog.getByRole('button', { name: 'Удалить фото', exact: true }).click()
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect.poll(() => trip.photo).toBe('')
  await page.goto('/dashboard/trips/trip/plan')
  await page.getByRole('button', { name: 'Добавить событие', exact: true }).click()
  await dialog.getByLabel(/^Название/).fill('Событие с фото')
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'event.png', mimeType: 'image/png', buffer: png })
  await expect(dialog.locator('img')).toHaveAttribute('src', 'http://localhost:8000/photos/2.png')
  await dialog.getByRole('button', { name: 'Добавить', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('article').locator('img')).toHaveAttribute(
    'src',
    'http://localhost:8000/photos/2.png',
  )
  expect(events[0]?.photo).toBe('http://localhost:8000/photos/2.png')
})
