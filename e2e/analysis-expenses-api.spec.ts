import { expect, test } from '@playwright/test'

for (const width of [1440, 390]) {
  test(`imports current analysis into expenses without duplicates at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    let reject = true
    let current = true
    let viewer = false
    let imported = false
    let writes = 0
    const expense = {
      id: 'expense',
      tripId: 'trip',
      title: 'Билет в музей',
      categoryId: null,
      amount: '850.50',
      currency: 'RUB',
    }
    await page.route('**/api/v1/**', async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname.replace('/api/v1/', '')
      const headers = {
        'Access-Control-Allow-Origin': 'http://localhost:5173',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      }
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (path === 'auth/csrf') return route.fulfill({ json: { data: { token: 'csrf' } }, headers })
      if (path === 'users/me')
        return route.fulfill({
          json: {
            data: { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#eee' },
          },
          headers,
        })
      if (path === 'trips/trip/expenses/from-analysis') {
        writes += 1
        if (reject)
          return route.fulfill({
            status: 409,
            json: { message: 'Обновите расчёт всей поездки перед сохранением расходов' },
            headers,
          })
        const created = imported ? 0 : 1
        imported = true
        return route.fulfill({
          json: { data: [expense], meta: { created, skipped: created ? 0 : 1 } },
          headers,
        })
      }
      if (path.endsWith('/cost-estimate'))
        return route.fulfill({
          json: {
            data: {
              calculatedAt: '2099-01-01T10:00:00Z',
              isCurrent: current,
              costs: [
                { eventId: 'paid', amount: '850.50' },
                { eventId: 'free', amount: '0.00' },
              ],
            },
          },
          headers,
        })
      if (path.endsWith('/expenses/summary'))
        return route.fulfill({
          json: {
            data: {
              total: imported ? '850.50' : '0.00',
              count: imported ? 1 : 0,
              currency: 'RUB',
              byCategory: [],
            },
          },
          headers,
        })
      const event = {
        tripId: 'trip',
        startDate: '2099-01-01',
        endDate: '2099-01-01',
        startTime: '10:00:00',
        endTime: '11:00:00',
        description: '',
        photo: '',
      }
      const data: Record<string, unknown[]> = {
        trips: [
          {
            id: 'trip',
            name: 'Рим',
            country: 'Италия',
            startDate: '2099-01-01',
            endDate: '2099-01-01',
            role: viewer ? 'viewer' : 'organizer',
          },
        ],
        'trips/trip/events': [
          { ...event, id: 'paid', title: expense.title },
          { ...event, id: 'free', title: 'Бесплатная прогулка' },
        ],
        'trips/trip/expenses': imported ? [expense] : [],
      }
      return route.fulfill({
        json: { data: data[path] ?? [], meta: { nextCursor: null } },
        headers,
      })
    })
    await page.goto('/dashboard/trips/trip/plan')
    await page.getByRole('button', { name: 'Стоимость', exact: true }).click()
    const drawer = page.getByRole('dialog')
    await expect(
      drawer.getByRole('button', { name: 'Сохранить расходы', exact: true }),
    ).toHaveCount(0)
    await drawer.getByRole('button', { name: 'Вся поездка', exact: true }).click()
    const save = drawer.getByRole('button', { name: 'Сохранить расходы', exact: true })
    await expect(save).toBeEnabled()
    await save.click()
    await expect(
      drawer.getByText('Обновите расчёт всей поездки перед сохранением расходов', { exact: true }),
    ).toBeVisible()
    reject = false
    await save.click()
    await expect(page.getByText('Расходы сохранены: 1', { exact: true })).toBeVisible()
    await save.click()
    await expect(
      page.getByText('Все расходы из анализа уже сохранены', { exact: true }),
    ).toBeVisible()
    await page.goto('/dashboard/trips/trip/expenses')
    await expect(page.getByText('Билет в музей', { exact: true })).toHaveCount(1)
    await expect(page.getByText('Бесплатная прогулка', { exact: true })).toHaveCount(0)
    await page.reload()
    await expect(page.getByText('Билет в музей', { exact: true })).toHaveCount(1)
    current = false
    await page.goto('/dashboard/trips/trip/plan')
    await page.getByRole('button', { name: 'Стоимость', exact: true }).click()
    await drawer.getByRole('button', { name: 'Вся поездка', exact: true }).click()
    await expect(save).toBeDisabled()
    viewer = true
    current = true
    await page.reload()
    await page.getByRole('button', { name: 'Стоимость', exact: true }).click()
    await drawer.getByRole('button', { name: 'Вся поездка', exact: true }).click()
    await expect(save).toHaveCount(0)
    expect(writes).toBe(3)
  })
}
