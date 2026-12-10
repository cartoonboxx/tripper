import { expect, test } from '@playwright/test'

test('dashboard has no demo records and retains standard checklists', async ({ page }) => {
  await page.route('**/api/v1/users/me', (route) =>
    route.fulfill({
      json: { data: { id: 'user', name: '', email: '' } },
      headers: {
        'Access-Control-Allow-Origin': 'http://localhost:5173',
        'Access-Control-Allow-Credentials': 'true',
      },
    }),
  )
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const [path, heading] of [
    ['/dashboard', 'Здесь начнётся ваше путешествие'],
    ['/dashboard/trips', 'Здесь начнётся ваше путешествие'],
    ['/dashboard/places', 'Сохраним что-нибудь интересное?'],
    ['/dashboard/expenses', 'Пока без расходов'],
    ['/dashboard/archive', 'Ваши истории ещё впереди'],
  ]) {
    await page.goto(path!)
    await expect(page.getByRole('heading', { name: heading!, exact: true })).toBeVisible()
    await expect(page.locator('main')).not.toContainText('Флоренция')
    await expect(page.locator('main')).not.toContainText('Александр')
  }
  await page.goto('/dashboard/checklists')
  await expect(page.getByText('Подготовка к поездке', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Вещи в дорогу', { exact: true }).first()).toBeVisible()
  await page.goto('/dashboard/settings')
  await expect(page.getByRole('textbox', { name: 'Ваше имя *', exact: true })).toHaveValue('')
  await expect(page.getByRole('textbox', { name: 'Электронная почта', exact: true })).toHaveValue(
    '',
  )
  expect(errors).toEqual([])
})
