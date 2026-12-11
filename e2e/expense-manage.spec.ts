import { expect, test } from '@playwright/test'

for (const width of [1440, 390]) {
  test(`edits and deletes expenses and refreshes the API summary at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    let expense: Record<string, unknown> | null = {
      id: 'expense',
      tripId: 'trip',
      title: 'Обед',
      amount: '10.25',
      categoryId: 'food',
    }
    let rejectPatch = true
    let rejectDelete = true
    let rejectSummary = true
    let total = '1000.25'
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
      if (path.endsWith('/summary')) {
        if (rejectSummary) {
          await route.fulfill({ status: 500, json: { message: 'Итоги недоступны' }, headers })
          return
        }
        await route.fulfill({
          json: { data: { total, count: expense ? 1 : 0, currency: 'RUB', byCategory: [] } },
          headers,
        })
        return
      }
      if (request.method() === 'PATCH') {
        writes.push(request.postDataJSON())
        if (rejectPatch) {
          await route.fulfill({
            status: 422,
            json: { message: 'Не удалось сохранить расход' },
            headers,
          })
          return
        }
        expense = { ...expense, ...request.postDataJSON() }
        total = '2000.50'
        await route.fulfill({ json: { data: expense }, headers })
        return
      }
      if (request.method() === 'DELETE') {
        if (rejectDelete) {
          await route.fulfill({
            status: 500,
            json: { message: 'Не удалось удалить расход' },
            headers,
          })
          return
        }
        expense = null
        total = '0.00'
        await route.fulfill({ status: 204, headers })
        return
      }
      const collections: Record<string, unknown[]> = {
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
      await route.fulfill({
        json: { data: collections[path] ?? [], meta: { nextCursor: null } },
        headers,
      })
    })
    await page.goto('/dashboard/expenses')
    await expect(page.getByText('Итоги недоступны', { exact: false })).toBeVisible()
    rejectSummary = false
    await page.getByRole('button', { name: 'Повторить', exact: true }).click()
    const totalCard = page
      .getByText('Общие расходы', { exact: true })
      .locator('..')
      .locator('strong')
    await expect(totalCard).toContainText(/1\s*000/)
    await page.getByRole('button', { name: 'Изменить', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByLabel('Категория', { exact: true })).toHaveValue('food')
    await dialog.getByLabel(/^Название/).fill('Ужин')
    await dialog.getByLabel(/^Сумма/).fill('123.45')
    await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect(dialog.getByText('Не удалось сохранить расход', { exact: true })).toBeVisible()
    await expect(dialog.getByLabel(/^Сумма/)).toHaveValue('123.45')
    rejectPatch = false
    await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByText('Ужин', { exact: true })).toBeVisible()
    await expect(totalCard).toContainText(/2\s*000/)
    expect(writes[1]).toEqual({ title: 'Ужин', amount: '123.45', categoryId: 'food' })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    await page.getByRole('button', { name: 'Удалить', exact: true }).click()
    await dialog.getByRole('button', { name: 'Удалить', exact: true }).click()
    await expect(dialog.getByText('Не удалось удалить расход', { exact: true })).toBeVisible()
    await expect(page.getByText('Ужин', { exact: true })).toBeVisible()
    rejectDelete = false
    await dialog.getByRole('button', { name: 'Удалить', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByText('Ужин', { exact: true })).toHaveCount(0)
    await expect(totalCard).toContainText('0')
  })
}
