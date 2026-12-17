import { expect, test } from '@playwright/test'

for (const width of [1440, 375]) {
  test(`archived trips can be edited and restored at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const trip = {
      id: 'petersburg',
      name: 'Выходные в Петербурге',
      country: 'Россия',
      startDate: '2020-01-01',
      endDate: '2020-01-03',
      photo: '',
      notes: '',
      archived: true,
      role: 'organizer',
    }
    const florence = {
      ...trip,
      id: 'florence',
      name: 'Флоренция',
      country: 'Италия',
      archived: false,
    }
    await page.route('**/api/v1/**', async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname.replace('/api/v1/', '')
      const headers = {
        'Access-Control-Allow-Origin': request.headers().origin || 'http://localhost:5173',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
        'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS',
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
      if (path === 'trips/petersburg' && request.method() === 'PATCH') {
        Object.assign(trip, request.postDataJSON())
        return route.fulfill({ json: { data: trip }, headers })
      }
      return route.fulfill({
        json: { data: path === 'trips' ? [trip, florence] : [], meta: { nextCursor: null } },
        headers,
      })
    })
    await page.goto('/dashboard/trips')
    const menu = page.locator('[class*="tripCardTitle"]').getByRole('button')
    await expect(page.getByRole('heading', { name: 'Флоренция', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Завершённые', exact: true })).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'Выходные в Петербурге', exact: true }),
    ).toHaveCount(0)
    await menu.click()
    await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByLabel('Название поездки')).toHaveValue('Флоренция')
    await expect(dialog.getByLabel('Статус поездки')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Отмена', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await page.goto('/dashboard/archive')
    const card = page.getByRole('heading', { name: trip.name, exact: true })
    await expect(card).toBeVisible()
    await expect(page.getByText('В архиве', { exact: true })).toBeVisible()
    await menu.click()
    await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
    await expect(dialog.getByLabel('Статус поездки')).toHaveCount(0)
    await dialog.getByLabel('Заметки о поездке').fill('Воспоминания о Петербурге')
    await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByText('В архиве', { exact: true })).toBeVisible()
    await page.goto('/dashboard/trips/petersburg/plan')
    await expect(page.getByText('В архиве', { exact: true })).toBeVisible()
    await page.goto('/dashboard/archive')
    await menu.click()
    await page.getByRole('button', { name: 'Восстановить', exact: true }).click()
    await expect(card).toHaveCount(0)
    await page.goto('/dashboard/trips')
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Выходные в Петербурге', exact: true }),
    ).toBeVisible()
    expect(trip).toMatchObject({ archived: false, notes: 'Воспоминания о Петербурге' })
  })
}
