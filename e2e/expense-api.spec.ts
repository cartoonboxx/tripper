import { expect, test } from '@playwright/test'

test('adds expenses with category IDs and cents, preserving rejected forms', async ({ page }) => {
  let reject = true
  let received: unknown
  let expense: Record<string, unknown> | undefined
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1/', '')
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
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
        json: {
          data: { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#e9dfcf' },
        },
        headers,
      })
      return
    }
    if (request.method() === 'POST') {
      received = request.postDataJSON()
      if (reject) {
        await route.fulfill({ status: 422, json: { message: 'Категория недоступна' }, headers })
        return
      }
      expense = { ...(received as object), id: 'expense', tripId: 'trip' }
      await route.fulfill({ status: 201, json: { data: expense }, headers })
      return
    }
    const data: Record<string, unknown[]> = {
      trips: [
        {
          id: 'trip',
          name: 'Рим',
          country: 'Италия',
          startDate: '2099-01-01',
          endDate: '2099-01-03',
          role: 'organizer',
        },
      ],
      categories: [{ id: 'food', name: 'Питание', domain: 'expenses' }],
      'trips/trip/expenses': expense ? [expense] : [],
    }
    await route.fulfill({ json: { data: data[path] ?? [], meta: { nextCursor: null } }, headers })
  })
  await page.goto('/dashboard/expenses')
  await page.getByRole('button', { name: 'Добавить расход', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Название/).fill('Обед')
  await dialog.getByLabel(/^Сумма/).fill('123.45')
  await dialog.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(dialog.getByText('Категория недоступна', { exact: true })).toBeVisible()
  await expect(dialog.getByLabel(/^Название/)).toHaveValue('Обед')
  reject = false
  await dialog.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('Обед', { exact: true })).toBeVisible()
  expect(received).toEqual({ title: 'Обед', categoryId: 'food', amount: '123.45' })
  await page.reload()
  await expect(page.getByText('Обед', { exact: true })).toBeVisible()
})
