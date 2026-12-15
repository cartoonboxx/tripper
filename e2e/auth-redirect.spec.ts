import { expect, test } from '@playwright/test'

for (const path of ['/login', '/registration']) {
  test(`redirects authenticated users from ${path} to dashboard`, async ({ page }) => {
    await page.route('**/api/v1/**', async (route) => {
      const authenticated = new URL(route.request().url()).pathname.endsWith('/users/me')
      await route.fulfill({
        headers: {
          'Access-Control-Allow-Origin': 'http://localhost:5173',
          'Access-Control-Allow-Credentials': 'true',
        },
        json: {
          data: authenticated
            ? { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#e9dfcf' }
            : [],
          meta: { nextCursor: null },
        },
      })
    })
    await page.goto(path)
    await expect(page).toHaveURL('/dashboard')
    await expect(page.getByRole('heading', { name: 'Мои поездки', exact: true })).toBeVisible()
    await page.reload()
    await expect(page).toHaveURL('/dashboard')
    await page.goto('/')
    await page.getByRole('link', { name: 'Войти', exact: true }).first().click()
    await expect(page).toHaveURL('/dashboard')
  })

  test(`allows unauthenticated users to open ${path}`, async ({ page }) => {
    await page.route('**/api/v1/users/me', (route) =>
      route.fulfill({
        status: 401,
        headers: {
          'Access-Control-Allow-Origin': 'http://localhost:5173',
          'Access-Control-Allow-Credentials': 'true',
        },
        json: { message: 'Требуется вход' },
      }),
    )
    await page.goto(path)
    await expect(page).toHaveURL(path)
    await expect(
      page.getByRole('button', {
        name: path === '/login' ? 'Войти' : 'Создать аккаунт',
        exact: true,
      }),
    ).toBeVisible()
  })
}
