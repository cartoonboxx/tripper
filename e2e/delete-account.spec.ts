import { expect, test } from '@playwright/test'

test('account deletion requires confirmation, keeps errors visible and clears authentication', async ({
  page,
}) => {
  let deleted = false
  let attempts = 0
  const csrfTokens: (string | undefined)[] = []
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
    if (path === 'users/me' && request.method() === 'DELETE') {
      attempts++
      csrfTokens.push(request.headers()['x-csrf-token'])
      if (request.postDataJSON().currentPassword !== 'correct-password')
        return route.fulfill({ status: 401, json: { message: 'Неверный текущий пароль' }, headers })
      deleted = true
      return route.fulfill({ status: 204, headers })
    }
    if (path === 'users/me') {
      if (deleted)
        return route.fulfill({ status: 401, json: { message: 'Требуется вход' }, headers })
      return route.fulfill({
        json: {
          data: { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#e9dfcf' },
        },
        headers,
      })
    }
    return route.fulfill({ json: { data: [], meta: { nextCursor: null } }, headers })
  })
  await page.goto('/dashboard/settings')
  await page.getByRole('button', { name: 'Удалить аккаунт', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Удалить навсегда' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Отмена' }).click()
  expect(attempts).toBe(0)
  await page.getByRole('button', { name: 'Удалить аккаунт', exact: true }).click()
  await dialog.getByLabel('Пароль для подтверждения').fill('wrong-password')
  await dialog.getByRole('button', { name: 'Удалить навсегда' }).click()
  await expect(dialog.getByText('Неверный текущий пароль', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/dashboard\/settings$/)
  await dialog.getByLabel('Пароль для подтверждения').fill('correct-password')
  await dialog.getByRole('button', { name: 'Удалить навсегда' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/dashboard/settings')
  await expect(page).toHaveURL(/\/login\?redirect=/)
  expect(attempts).toBe(2)
  expect(csrfTokens).toEqual(['csrf', 'csrf'])
})
