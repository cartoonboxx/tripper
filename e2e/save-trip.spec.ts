import { expect, test } from '@playwright/test'

test('creates and edits a trip through the API, preserving the form on failure', async ({
  page,
}) => {
  let trip: Record<string, unknown> | undefined
  const writes: { method: string; body: Record<string, unknown> }[] = []
  let fail = true
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1/', '')
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    }
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers })
      return
    }
    if (path === 'auth/csrf') {
      await route.fulfill({ json: { data: { token: 'csrf' } }, headers })
      return
    }
    if (path === 'users/me') {
      await route.fulfill({
        json: { data: { id: 'user', name: 'Анна', email: 'anna@example.test' } },
        headers,
      })
      return
    }
    if (['POST', 'PATCH'].includes(request.method())) {
      const body = request.postDataJSON() as Record<string, unknown>
      writes.push({ method: request.method(), body })
      if (fail) {
        await route.fulfill({
          status: 422,
          json: { message: 'Не удалось сохранить поездку' },
          headers,
        })
        return
      }
      trip = { ...body, id: 'trip', role: 'organizer' }
      await route.fulfill({
        status: request.method() === 'POST' ? 201 : 200,
        json: { data: trip },
        headers,
      })
      return
    }
    await route.fulfill({
      json: { data: path === 'trips' && trip ? [trip] : [], meta: { nextCursor: null } },
      headers,
    })
  })
  await page.goto('/dashboard/trips/new')
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Название поездки/).fill('Рим')
  await dialog.getByLabel(/^Страна или регион/).fill('Италия')
  await dialog.getByLabel(/^Начало поездки/).fill('01.01.2099')
  await dialog.getByLabel(/^Конец поездки/).fill('03.01.2099')
  await dialog.getByLabel('Заметки о поездке').fill('Посетить музей')
  await dialog.getByRole('button', { name: 'Создать поездку', exact: true }).click()
  await expect(dialog.getByText('Не удалось сохранить поездку', { exact: true })).toBeVisible()
  await expect(dialog.getByLabel(/^Название поездки/)).toHaveValue('Рим')
  fail = false
  await dialog.getByRole('button', { name: 'Создать поездку', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard\/trips\/trip\/plan$/)
  await page.goto('/dashboard/trips/trip/edit')
  await expect(dialog.getByLabel(/^Название поездки/)).toHaveValue('Рим')
  await dialog.getByLabel(/^Название поездки/).fill('Рим и окрестности')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard\/trips\/trip\/plan$/)
  expect(writes.map((write) => write.method)).toEqual(['POST', 'POST', 'PATCH'])
  expect(writes[1]?.body).toEqual({
    name: 'Рим',
    country: 'Италия',
    startDate: '2099-01-01',
    endDate: '2099-01-03',
    notes: 'Посетить музей',
    photo: '',
  })
  expect(writes[2]?.body.name).toBe('Рим и окрестности')
  await page.goto('/dashboard/trips')
  await expect(page.getByText('Рим и окрестности', { exact: true })).toHaveCount(1)
})
