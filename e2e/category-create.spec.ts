import { expect, test } from '@playwright/test'

test('creates expense and place categories, handles errors and reloads them', async ({ page }) => {
  const categories: { id: string; name: string; domain: string }[] = []
  let reject = true
  const writes: unknown[] = []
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
    if (path === 'categories' && request.method() === 'POST') {
      const body = request.postDataJSON() as { name: string; domain: string }
      writes.push(body)
      if (reject) {
        await route.fulfill({
          status: 500,
          json: { message: 'Не удалось сохранить категорию' },
          headers,
        })
        return
      }
      const category = { ...body, ownerId: 'user', id: `category-${categories.length}` }
      categories.push(category)
      await route.fulfill({ status: 201, json: { data: category }, headers })
      return
    }
    if (request.method() === 'POST') {
      writes.push(request.postDataJSON())
      await route.fulfill({
        status: 201,
        json: { data: { id: 'expense', tripId: 'trip', ...request.postDataJSON() } },
        headers,
      })
      return
    }
    const collections: Record<string, unknown[]> = {
      categories,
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
    }
    await route.fulfill({
      json: { data: collections[path] ?? [], meta: { nextCursor: null } },
      headers,
    })
  })
  await page.goto('/dashboard/settings')
  const expenses = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Категории расходов', exact: true }) })
  const places = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Категории мест', exact: true }) })
  await expenses.getByLabel('Новая категория').fill(' Кофе ')
  await expenses.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(expenses.getByText('Не удалось сохранить категорию', { exact: true })).toBeVisible()
  await expect(expenses.getByLabel('Новая категория')).toHaveValue(' Кофе ')
  reject = false
  await expenses.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(expenses.getByText('Кофе', { exact: true })).toBeVisible()
  await expect(expenses.getByLabel('Новая категория')).toHaveValue('')
  await expenses.getByLabel('Новая категория').fill('кофе')
  await expenses.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(
    expenses.getByText('Категория с таким названием уже существует.', { exact: true }),
  ).toBeVisible()
  expect(writes).toHaveLength(2)
  await places.getByLabel('Новая категория').fill('Пекарни')
  await places.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(places.getByText('Пекарни', { exact: true })).toBeVisible()
  await page.reload()
  await expect(expenses.getByText('Кофе', { exact: true })).toBeVisible()
  await expect(places.getByText('Пекарни', { exact: true })).toBeVisible()
  await page.goto('/dashboard/expenses')
  await page.getByRole('button', { name: 'Добавить расход', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Название/).fill('Латте')
  await dialog.getByLabel(/^Сумма/).fill('200')
  await dialog.getByLabel('Категория', { exact: true }).selectOption('category-0')
  await dialog.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(writes).toContainEqual({ title: 'Латте', amount: '200', categoryId: 'category-0' })
})
