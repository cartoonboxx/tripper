import { expect, test } from '@playwright/test'

test('deletes personal and default categories, handles errors and keeps them hidden after reload', async ({
  page,
}) => {
  let reject = true
  const removed = new Set<string>()
  let deletedPath = ''
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1/', '')
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS',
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
    if (request.method() === 'DELETE') {
      deletedPath = path
      if (reject)
        return route.fulfill({
          status: 500,
          json: { message: 'Не удалось удалить категорию' },
          headers,
        })
      removed.add(path)
      return route.fulfill({ status: 204, headers })
    }
    const categories: {
      id: string
      ownerId: string | null
      domain: string
      name: string
      isActive?: boolean
    }[] = [
      {
        id: 'default',
        ownerId: null,
        domain: 'places',
        name: 'Музей',
        isActive: !removed.has('categories/default'),
      },
      {
        id: 'food',
        ownerId: null,
        domain: 'expenses',
        name: 'Питание',
        isActive: !removed.has('categories/food'),
      },
    ]
    if (!removed.has('categories/custom'))
      categories.push({ id: 'custom', ownerId: 'user', domain: 'places', name: 'Моя категория' })
    return route.fulfill({
      json: { data: path === 'categories' ? categories : [], meta: { nextCursor: null } },
      headers,
    })
  })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/dashboard/settings')
  const row = page.getByRole('listitem').filter({ hasText: 'Моя категория' })
  await row.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(page.getByText('Не удалось удалить категорию', { exact: true })).toBeVisible()
  await expect(row).toBeVisible()
  reject = false
  await row.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(row).toHaveCount(0)
  expect(deletedPath).toBe('categories/custom')
  for (const name of ['Музей', 'Питание']) {
    const item = page.getByRole('listitem').filter({ hasText: name })
    await item.getByRole('button', { name: 'Удалить', exact: true }).click()
    await expect(item).toHaveCount(0)
  }
  expect(removed).toEqual(new Set(['categories/custom', 'categories/default', 'categories/food']))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Категории мест' })).toBeVisible()
  await expect(page.getByText('Музей', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Питание', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Моя категория', { exact: true })).toHaveCount(0)
  await page.goto('/dashboard/places')
  await page.getByRole('button', { name: 'Добавить место', exact: true }).first().click()
  await expect(
    page.getByText('Чтобы сохранить место, добавьте категорию мест в настройках.'),
  ).toBeVisible()
})
