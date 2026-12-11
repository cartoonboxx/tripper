import { expect, test } from '@playwright/test'

test('loads travel data after authentication into trips, profile and places', async ({ page }) => {
  const paths: string[] = []
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace('/api/v1/', '')
    paths.push(path)
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    }
    if (request.method() === 'OPTIONS' || path === 'auth/logout') {
      await route.fulfill({ status: 204, headers })
      return
    }
    if (path === 'auth/csrf') {
      await route.fulfill({ json: { data: { token: 'csrf-token' } }, headers })
      return
    }
    if (path === 'users/me') {
      await route.fulfill({
        json: { data: { id: 'user', name: 'Анна API', email: 'anna@example.test' } },
        headers,
      })
      return
    }
    const collections: Record<string, unknown[]> = {
      trips: [
        {
          id: 'trip',
          name: 'Рим из API',
          country: 'Италия',
          startDate: '2099-01-01',
          endDate: '2099-01-03',
          photo: '',
          notes: '',
          role: 'organizer',
        },
      ],
      categories: [{ id: 'museum', name: 'Музеи API', domain: 'places' }],
      places: [
        {
          id: 'place',
          name: 'Музей из API',
          categoryId: 'museum',
          address: 'Рим',
          latitude: null,
          longitude: null,
          photo: '',
          description: '',
        },
      ],
    }
    await route.fulfill({
      json: { data: collections[path] ?? [], meta: { nextCursor: null } },
      headers,
    })
  })
  await page.goto('/dashboard/trips')
  await expect(page.getByText('Рим из API', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Анна API', { exact: true })).toBeVisible()
  await page.goto('/dashboard/settings')
  await expect(page.getByLabel(/^Ваше имя/)).toHaveValue('Анна API')
  await expect(page.getByLabel(/^Электронная почта/)).toHaveValue('anna@example.test')
  await page.goto('/dashboard/places')
  await expect(page.getByText('Музей из API', { exact: true }).first()).toBeVisible()
  expect(paths).toEqual(
    expect.arrayContaining([
      'trips',
      'categories',
      'places',
      'checklists',
      'trips/trip/events',
      'trips/trip/members',
      'trips/trip/expenses',
    ]),
  )
})
