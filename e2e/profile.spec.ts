import { expect, test } from '@playwright/test'
import { mockDashboardApi } from './fixtures/dashboard-api'

test('saves profile and avatar color, preserves rejected changes and reloads saved data', async ({
  page,
}) => {
  let profile = { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#e9dfcf' }
  const changes: unknown[] = []
  let reject = true
  let finish!: () => void
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1/', '')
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
    if (path === 'auth/csrf') {
      await route.fulfill({ json: { data: { token: 'profile-csrf' } }, headers })
      return
    }
    if (path === 'users/me' && request.method() === 'PATCH') {
      const body = request.postDataJSON() as Omit<typeof profile, 'id'>
      changes.push({ body, token: request.headers()['x-csrf-token'] })
      if (reject) {
        await route.fulfill({
          status: 409,
          json: { error: { message: 'Пользователь с таким email уже существует' } },
          headers,
        })
        return
      }
      await new Promise<void>((resolve) => {
        finish = resolve
      })
      profile = { ...profile, ...body }
      await route.fulfill({ json: { data: profile }, headers })
      return
    }
    if (path === 'users/me') {
      await route.fulfill({ json: { data: profile }, headers })
      return
    }
    await route.fulfill({ json: { data: [], meta: { nextCursor: null } }, headers })
  })
  await page.goto('/dashboard/settings')
  const name = page.getByLabel(/^Ваше имя/)
  const email = page.getByLabel(/^Электронная почта/)
  const color = page.getByRole('button', { name: 'Цвет аватара', exact: true })
  const save = page.getByRole('button', { name: 'Сохранить изменения', exact: true })
  await expect(color.locator('span')).toHaveCSS('background-color', 'rgb(233, 223, 207)')
  await expect(save).toBeDisabled()
  await name.fill('Мария Котова')
  await email.fill('maria@example.test')
  await color.click()
  await page.getByLabel(/Свой цвет/).fill('#123456')
  await page.getByRole('button', { name: 'Применить' }).click()
  const preview = page.locator('main span').filter({ hasText: /^МК$/ })
  await expect(preview).toHaveCSS('background-color', 'rgb(18, 52, 86)')
  await save.click()
  await expect(
    page.getByText('Пользователь с таким email уже существует', { exact: true }),
  ).toBeVisible()
  await expect(name).toHaveValue('Мария Котова')
  await expect(color.locator('span')).toHaveCSS('background-color', 'rgb(18, 52, 86)')
  await expect(page.locator('header').getByText('Анна', { exact: true })).toBeVisible()
  await expect(save).toBeEnabled()
  reject = false
  await save.click()
  await expect.poll(() => changes.length).toBe(2)
  await expect(save).toBeDisabled()
  await expect(color).toBeDisabled()
  finish()
  await expect(page.locator('[popover="manual"]')).toHaveText('Профиль сохранён')
  await expect(page.locator('header').getByText('Мария Котова', { exact: true })).toBeVisible()
  await expect(page.locator('header span').filter({ hasText: /^МК$/ })).toHaveCSS(
    'background-color',
    'rgb(18, 52, 86)',
  )
  await expect(save).toBeDisabled()
  expect(changes[1]).toEqual({
    body: { name: 'Мария Котова', email: 'maria@example.test', avatarColor: '#123456' },
    token: 'profile-csrf',
  })
  await page.reload()
  await expect(name).toHaveValue('Мария Котова')
  await expect(email).toHaveValue('maria@example.test')
  await expect(color.locator('span')).toHaveCSS('background-color', 'rgb(18, 52, 86)')
})

test('avatar color has a full touch target on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await mockDashboardApi(page)
  await page.goto('/dashboard/settings')
  const color = page.getByRole('button', { name: 'Цвет аватара', exact: true })
  await expect(color).toBeInViewport()
  const bounds = (await color.boundingBox())!
  expect(bounds.height).toBeGreaterThanOrEqual(44)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320)
  await color.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('radio')).toHaveCount(10)
  await dialog.getByRole('radio', { name: 'Бирюзовый' }).check()
  await dialog.getByRole('button', { name: 'Отмена' }).click()
  await expect(dialog).toHaveCount(0)
  await color.click()
  await expect(dialog.getByRole('radio', { name: 'Песочный' })).toBeChecked()
  await dialog.getByRole('radio', { name: 'Бирюзовый' }).check()
  await dialog.getByRole('button', { name: 'Применить' }).click()
  await expect(color.locator('span')).toHaveCSS('background-color', 'rgb(112, 215, 222)')
})
