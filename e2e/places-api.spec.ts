import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { mockMapbox, picker, addressMapButton } from './fixtures/mapbox'

test('edits saved places, preserves rejected forms and deletes through API', async ({ page }) => {
  await mockMapbox(page)
  const photo = readFileSync('src/assets/images/gallery.jpg')
  await page.route('**/photos/place.jpg', (route) =>
    route.fulfill({ contentType: 'image/jpeg', body: photo }),
  )
  await page.route('**/geocode/v6/batch?**', (route) =>
    route.fulfill({ json: { batch: [{ features: [] }] } }),
  )
  let reject = true
  let received: unknown
  let place: Record<string, unknown> | undefined = {
    id: 'place',
    name: 'Музей',
    categoryId: 'museum',
    address: 'Улица',
    latitude: '0',
    longitude: '37.6',
    description: '',
    photo: null,
  }
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1/', '')
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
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
    if (path === 'media')
      return route.fulfill({ status: 201, json: { data: { photo: '/photos/place.jpg' } }, headers })
    if (request.method() === 'POST' && path === 'places') {
      received = request.postDataJSON()
      place = { ...(received as object), id: 'new-place', photo: null }
      return route.fulfill({ status: 201, json: place, headers })
    }
    if (request.method() === 'PATCH') {
      received = request.postDataJSON()
      if (reject)
        return route.fulfill({ status: 422, json: { message: 'Не удалось сохранить' }, headers })
      place = { ...place, ...(received as object) }
      return route.fulfill({ json: place, headers })
    }
    if (request.method() === 'DELETE') {
      place = undefined
      return route.fulfill({ status: 204, headers })
    }
    const data: Record<string, unknown[]> = {
      trips: [{ id: 'trip', name: 'Поездка', startDate: '2020-01-01', endDate: '2020-01-01' }],
      'trips/trip/events': [
        {
          id: 'event',
          tripId: 'trip',
          title: 'Экскурсия',
          placeId: 'place',
          startDate: '2020-01-01',
          startTime: '10:00',
          endTime: '11:00',
        },
      ],
      categories: [{ id: 'museum', name: 'Музей', domain: 'places' }],
      places: place ? [place] : [],
    }
    return route.fulfill({ json: { data: data[path] ?? [], meta: { nextCursor: null } }, headers })
  })
  await page.goto('/dashboard/places')
  await page.getByRole('link', { name: 'Без региона' }).click()
  await expect(page.getByText('Посещено', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Музей', exact: true }).click()
  await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Название/).fill('Новый музей')
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'place.jpg', mimeType: 'image/jpeg', buffer: photo })
  await expect(dialog.locator('img')).toHaveAttribute(
    'src',
    'http://localhost:8000/photos/place.jpg',
  )
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(dialog.getByText('Не удалось сохранить', { exact: true })).toBeVisible()
  await expect(dialog.getByLabel(/^Название/)).toHaveValue('Новый музей')
  reject = false
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(received).toEqual({
    name: 'Новый музей',
    photo: 'http://localhost:8000/photos/place.jpg',
    categoryId: 'museum',
    address: 'Улица',
    latitude: '0',
    longitude: '37.6',
    description: '',
  })
  await page.reload()
  await page.getByRole('button', { name: 'Новый музей', exact: true }).first().click()
  await expect(page.getByRole('img', { name: 'Новый музей', exact: true }).last()).toHaveAttribute(
    'src',
    'http://localhost:8000/photos/place.jpg',
  )
  await page.getByRole('button', { name: 'Удалить место', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Новый музей', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Все регионы' }).click()
  await expect(page).toHaveURL('/dashboard/places')
  await page.reload()
  await expect(page.getByText('Сохраним что-нибудь интересное?', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Добавить место', exact: true }).first().click()
  await page
    .getByRole('dialog')
    .getByLabel(/^Название/)
    .fill('Парк')
  await expect(page.getByLabel(/^Широта/)).toHaveCount(0)
  await expect(page.getByLabel(/^Долгота/)).toHaveCount(0)
  await page.getByRole('dialog').getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.getByText('Выберите место на карте.', { exact: true })).toBeVisible()
  await addressMapButton(page).click()
  await expect(picker(page).locator('.mapboxgl-canvas')).toBeVisible()
  await expect(picker(page).getByText('Загружаем карту…', { exact: true })).toHaveCount(0)
  await picker(page)
    .locator('.mapboxgl-canvas')
    .click({ position: { x: 100, y: 100 } })
  await expect(picker(page).getByLabel('Улица и дом')).toHaveValue('Тверская улица, 7')
  await picker(page).getByRole('button', { name: 'Сохранить адрес', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await page.getByRole('link', { name: 'Без региона' }).click()
  await expect(page.getByRole('button', { name: 'Парк', exact: true })).toBeVisible()
})
