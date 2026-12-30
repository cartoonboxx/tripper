import { expect, test } from '@playwright/test'

test('registration uses CSRF and shows an API error without losing form values', async ({
  page,
}) => {
  let csrfRequested = false
  let receivedBody: unknown
  let receivedToken: string | undefined
  await page.route('**/api/v1/{auth/**,users/me}', async (route) => {
    const request = route.request()
    const headers = {
      'Access-Control-Allow-Origin': request.headers().origin || new URL(request.url()).origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    }
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers })
      return
    }
    if (request.url().endsWith('/users/me')) {
      await route.fulfill({ status: 401, headers, json: { message: 'Требуется вход' } })
      return
    }
    if (request.url().endsWith('/csrf')) {
      csrfRequested = true
      await route.fulfill({ json: { data: { token: 'test-csrf-token' } }, headers })
      return
    }
    receivedBody = request.postDataJSON()
    receivedToken = request.headers()['x-csrf-token']
    await route.fulfill({
      status: 409,
      json: { message: 'Пользователь с таким email уже существует' },
      headers,
    })
  })
  await page.goto('/registration')
  await page.getByLabel('Ваше имя', { exact: false }).fill('Анна')
  await page.getByLabel('Электронная почта', { exact: false }).fill('anna@example.test')
  await page.getByLabel('Пароль', { exact: false }).fill('secure-password')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Создать аккаунт' }).click()
  const toast = page.locator('[popover="manual"]')
  await expect(toast).toHaveText('Пользователь с таким email уже существует')
  await expect(toast).toBeVisible()
  expect(await toast.evaluate((element) => element.matches(':popover-open'))).toBe(true)
  await expect(page.locator('form')).not.toContainText('Пользователь с таким email уже существует')
  expect(csrfRequested).toBe(true)
  expect(receivedToken).toBe('test-csrf-token')
  expect(receivedBody).toMatchObject({
    name: 'Анна',
    email: 'anna@example.test',
    password: 'secure-password',
    accepted: true,
  })
  await expect(page.getByLabel('Электронная почта', { exact: false })).toHaveValue(
    'anna@example.test',
  )
  await expect(page.getByRole('button', { name: 'Создать аккаунт' })).toBeEnabled()
  await expect(toast).toBeHidden({ timeout: 5000 })
})
