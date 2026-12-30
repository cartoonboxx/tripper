import { expect, test } from '@playwright/test'
import { mockDashboardApi } from './fixtures/dashboard-api'
import { mockMapbox } from './fixtures/mapbox'

test('saved place drawer shows a map only when coordinates or an address are available', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await mockMapbox(page)
  await page.route('**/geocode/v6/batch?**', (route) =>
    route.fulfill({ json: { batch: [{ features: [] }] } }),
  )
  await mockDashboardApi(page, {
    places: [
      {
        id: '1',
        name: 'Музей',
        address: 'Тверская улица, 7',
        latitude: '55.757',
        longitude: '37.615',
      },
      { id: '2', name: 'Кафе', address: '', latitude: null, longitude: null },
      { id: '3', name: 'Парк', address: 'Тверская улица, 7', latitude: null, longitude: null },
    ],
  })
  await page.goto('/dashboard/places')
  await page.getByRole('link', { name: /Без региона/ }).click()
  const drawer = page.getByRole('dialog')
  for (const name of ['Музей', 'Парк']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(drawer.getByText('Тверская улица, 7')).toHaveCount(1)
    await expect(drawer.locator('.mapboxgl-marker')).toBeVisible()
    await drawer.getByRole('button', { name: '+', exact: true }).click()
    await expect(drawer.getByRole('button', { name: 'Редактировать' })).toBeInViewport()
    await drawer.locator('header button').click()
    await expect(drawer).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Кафе', exact: true }).click()
  await expect(drawer.getByText('Адрес не указан')).toBeVisible()
  await expect(drawer.locator('.mapboxgl-canvas')).toHaveCount(0)
})
