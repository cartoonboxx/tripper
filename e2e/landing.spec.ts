import { expect, test } from '@playwright/test'

test('landing links open the application and its sections', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Мир большой. Планы — ваши.')
  await page.getByRole('link', { name: 'Возможности', exact: true }).first().click()
  await expect(page).toHaveURL('/#features')
  await expect(
    page.getByRole('heading', { name: 'Всё важное. В одном путешествии.' }),
  ).toBeInViewport()
  await page.getByRole('link', { name: 'Создать поездку', exact: true }).first().click()
  await expect(page).toHaveURL('/login')
  await page.goto('/')
  await page.getByRole('link', { name: 'Войти', exact: true }).click()
  await expect(page).toHaveURL('/login')
})

test('legacy routes redirect and dashboard navigation stays under dashboard', async ({ page }) => {
  await page.goto('/trips/florence/overview?source=bookmark')
  await expect(page).toHaveURL('/dashboard/trips/florence/plan?source=bookmark')
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Мои поездки', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Места', exact: true }).first().click()
  await expect(page).toHaveURL('/dashboard/places')
  await page.goto('/dashboard/trips/florence/participants')
  await expect(page.getByRole('heading', { name: 'Поездка не найдена', exact: true })).toBeVisible()
})

for (const width of [360, 768, 1440]) {
  test(`landing fits a ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Войти', exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
    await expect(page.locator('main figure')).toHaveCount(3)
    await page.screenshot({ path: `test-results/landing-${width}.png`, fullPage: true })
  })
}
