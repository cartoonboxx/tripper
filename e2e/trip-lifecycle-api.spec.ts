import { expect, test } from '@playwright/test'

test('archives, restores and deletes a past trip with server persistence and error handling', async ({
  page,
}) => {
  let trip: Record<string, unknown> | undefined = {
    id: 'trip',
    name: 'Прошлая поездка',
    country: 'Италия',
    startDate: '2020-01-01',
    endDate: '2020-01-03',
    photo: '',
    notes: '',
    archived: false,
    role: 'organizer',
  }
  let reject = true
  const writes: unknown[] = []
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1/', '')
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, PATCH, DELETE, OPTIONS',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (path === 'auth/csrf') return route.fulfill({ json: { data: { token: 'csrf' } }, headers })
    if (path === 'users/me')
      return route.fulfill({
        json: {
          data: { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#e9dfcf' },
        },
        headers,
      })
    if (request.method() === 'PATCH') {
      writes.push(request.postDataJSON())
      if (reject)
        return route.fulfill({
          status: 500,
          json: { message: 'Не удалось изменить архив' },
          headers,
        })
      trip = { ...trip, ...request.postDataJSON() }
      return route.fulfill({ json: { data: trip }, headers })
    }
    if (request.method() === 'DELETE') {
      if (reject)
        return route.fulfill({
          status: 500,
          json: { message: 'Не удалось удалить поездку' },
          headers,
        })
      trip = undefined
      return route.fulfill({ status: 204, headers })
    }
    return route.fulfill({
      json: { data: path === 'trips' && trip ? [trip] : [], meta: { nextCursor: null } },
      headers,
    })
  })
  await page.goto('/dashboard/trips')
  await page.locator('[class*="tripCardTitle"]').getByRole('button').click()
  await page.getByRole('button', { name: 'В архив', exact: true }).click()
  await expect(page.getByText('Не удалось изменить архив', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Прошлая поездка', exact: true })).toBeVisible()
  reject = false
  await page.locator('[class*="tripCardTitle"]').getByRole('button').click()
  await page.getByRole('button', { name: 'В архив', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Прошлая поездка', exact: true })).toHaveCount(0)
  await page.goto('/dashboard/archive')
  await expect(page.getByRole('heading', { name: 'Прошлая поездка', exact: true })).toBeVisible()
  await page.reload()
  await page.locator('[class*="tripCardTitle"]').getByRole('button').click()
  await page.getByRole('button', { name: 'Восстановить', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Прошлая поездка', exact: true })).toHaveCount(0)
  await page.goto('/dashboard/trips')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Прошлая поездка', exact: true })).toBeVisible()
  expect(writes).toEqual([{ archived: true }, { archived: true }, { archived: false }])
  await page.locator('[class*="tripCardTitle"]').getByRole('button').click()
  await page.getByRole('button', { name: 'Удалить поездку', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Отмена', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Прошлая поездка', exact: true })).toBeVisible()
  await page.locator('[class*="tripCardTitle"]').getByRole('button').click()
  await page.getByRole('button', { name: 'Удалить поездку', exact: true }).click()
  reject = true
  await page.getByRole('dialog').getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(
    page.getByRole('dialog').getByText('Не удалось удалить поездку', { exact: true }),
  ).toBeVisible()
  reject = false
  await page.getByRole('dialog').getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Прошлая поездка', exact: true })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Прошлая поездка', exact: true })).toHaveCount(0)
})
