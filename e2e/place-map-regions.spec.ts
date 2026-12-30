import { expect, test } from '@playwright/test'
import { mockDashboardApi } from './fixtures/dashboard-api'
import { geocodingEndpoint } from './fixtures/mapbox'

test('groups saved points by region and town and keeps places without coordinates', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await mockDashboardApi(page, {
    places: [
      { id: '1', name: 'Замок', latitude: '60.7', longitude: '28.7' },
      { id: '2', name: 'Дворец', latitude: '59.5', longitude: '30.1' },
      { id: '3', name: 'Озеро', latitude: '60.5', longitude: '30.5' },
      { id: '4', name: 'Кафе', latitude: null, longitude: null },
      { id: '5', name: 'Башня', latitude: '60.7', longitude: '28.7' },
    ],
  })
  let requests = 0
  await page.route(geocodingEndpoint, (route) => {
    requests++
    if (requests === 1) return route.fulfill({ status: 503 })
    const region = { feature_type: 'region', name: 'Ленинградская область' }
    const batch = ['Выборг', 'Гатчина', ''].map((name) => ({
      features: [
        { properties: name ? { feature_type: 'place', name, context: { region } } : region },
      ],
    }))
    return route.fulfill({ json: { batch } })
  })
  await page.goto('/dashboard/places')
  await page.getByRole('button', { name: 'По регионам' }).click()
  const request = page.waitForRequest('**/geocode/v6/batch?**')
  await page.getByRole('button', { name: 'Повторить' }).click()
  expect((await request).postDataJSON()).toHaveLength(3)
  const region = page.getByText('Ленинградская область', { exact: true })
  const city = page.getByText('Выборг', { exact: true })
  await expect(region).toBeVisible()
  await expect(page.getByText('За городом')).toBeVisible()
  await expect(page.getByText('Без региона')).toBeVisible()
  await city.click()
  await expect(page.getByText('Замок', { exact: true })).toBeHidden()
  await expect(page.getByText('Башня', { exact: true })).toBeHidden()
  await expect(page.getByText('Дворец', { exact: true })).toBeVisible()
  await region.click()
  await expect(page.getByText('Гатчина', { exact: true })).toBeHidden()
  await expect(page.getByText('Кафе', { exact: true })).toBeVisible()
  await region.click()
  await page.getByRole('textbox', { name: 'Поиск мест' }).fill('Дворец')
  await expect(city).toHaveCount(0)
  await expect(page.getByText('Гатчина', { exact: true })).toBeVisible()
  expect(requests).toBe(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
