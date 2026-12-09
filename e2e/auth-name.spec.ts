import { expect, test } from '@playwright/test'

for (const [route, button] of [
  ['/login', 'Войти'],
  ['/registration', 'Создать аккаунт'],
] as const) {
  test(`${route} retains its form without local authentication`, async ({ page }) => {
    await page.goto(route)
    await expect(page.locator('form')).toBeVisible()
    await expect(page.getByRole('button', { name: button, exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: button, exact: true })).toBeDisabled()
  })
}
