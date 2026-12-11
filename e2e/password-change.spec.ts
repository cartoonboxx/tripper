import { expect, test } from '@playwright/test'

test('password change validates confirmation, preserves errors and handles empty 204 responses', async ({
  page,
}) => {
  const requests: unknown[] = []
  const methods: string[] = []
  const tokens: (string | undefined)[] = []
  let succeed = false
  let finishRequest: (() => void) | undefined
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const headers = {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS',
    }
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers })
      return
    }
    if (request.url().endsWith('/auth/csrf')) {
      await route.fulfill({ json: { data: { token: 'password-csrf' } }, headers })
      return
    }
    if (request.url().endsWith('/users/me/password')) {
      methods.push(request.method())
      tokens.push(request.headers()['x-csrf-token'])
      requests.push(request.postDataJSON())
      if (!succeed) {
        await route.fulfill({
          status: 401,
          headers,
          json: { error: { message: 'Неверный текущий пароль' } },
        })
        return
      }
      await new Promise<void>((resolve) => {
        finishRequest = resolve
      })
      await route.fulfill({ status: 204, headers })
      return
    }
    if (!request.url().endsWith('/users/me')) {
      await route.fulfill({ json: { data: [], meta: { nextCursor: null } }, headers })
      return
    }
    await route.fulfill({
      json: { data: { id: 'user', name: 'Анна', email: 'anna@example.test' } },
      headers,
    })
  })

  await page.goto('/dashboard/settings')
  const current = page.getByLabel(/^Текущий пароль/)
  const next = page.getByLabel(/^Новый пароль/)
  const confirmation = page.getByLabel(/^Повторите новый пароль/)
  const submit = page.getByRole('button', { name: 'Изменить пароль', exact: true })
  await current.fill('old-password')
  await next.fill('new-password')
  await confirmation.fill('different-password')
  await submit.click()
  await expect(page.getByText('Пароли не совпадают', { exact: true })).toBeVisible()
  expect(requests).toEqual([])

  await confirmation.fill('new-password')
  await submit.click()
  await expect(page.getByText('Неверный текущий пароль', { exact: true })).toBeVisible()
  await expect(current).toHaveValue('old-password')
  await expect(next).toHaveValue('new-password')
  await expect(submit).toBeEnabled()
  await expect(page.locator('[popover="manual"]')).toBeHidden()

  succeed = true
  await submit.click()
  await expect.poll(() => requests.length).toBe(2)
  await expect(submit).toBeDisabled()
  await expect(current).toBeDisabled()
  finishRequest!()
  await expect(page.locator('[popover="manual"]')).toHaveText('Пароль успешно изменён')
  await expect(current).toHaveValue('')
  await expect(next).toHaveValue('')
  await expect(confirmation).toHaveValue('')
  await expect(current).toBeEnabled()
  expect(methods).toEqual(['PATCH', 'PATCH'])
  expect(tokens).toEqual(['password-csrf', 'password-csrf'])
  expect(requests).toEqual(
    Array(2).fill({ currentPassword: 'old-password', newPassword: 'new-password' }),
  )
})
