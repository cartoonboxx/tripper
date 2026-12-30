import { expect, test } from '@playwright/test'
import { mockDashboardApi } from './fixtures/dashboard-api'

test('places combine category and search filters, support custom categories and reset empty results', async ({
  page,
}) => {
  await mockDashboardApi(page, {
    categories: ['Парк', 'Галерея', 'Музей'].map((name) => ({ id: name, name, domain: 'places' })),
    places: [
      { id: 'park', name: 'Зелёный парк', categoryId: 'Парк' },
      { id: 'garden', name: 'Зелёный сад', categoryId: 'Галерея' },
      { id: 'museum', name: 'Исторический музей', categoryId: 'Музей' },
    ],
  })
  await page.goto('/dashboard/places')
  const group = page.getByText('Непосещённые', { exact: true })
  const caret = group.locator('svg')
  await expect(caret).toHaveCSS('transform', 'matrix(0, 1, -1, 0, 0, 0)')
  await group.click()
  await expect(caret).toHaveCSS('transform', 'none')
  await expect(page.getByText('Зелёный сад', { exact: true })).toBeHidden()
  await group.click()
  await expect(page.getByText('Зелёный сад', { exact: true })).toBeVisible()
  const category = page.getByRole('combobox', { name: 'Категория места', exact: true })
  const search = page.getByRole('textbox', { name: 'Поиск мест', exact: true })
  await search.fill('  зЕЛЁНЫЙ  ')
  await category.selectOption('Парк')
  await expect(group).toBeVisible()
  await expect(page.getByRole('button', { name: 'Зелёный парк', exact: true }).last()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Зелёный сад', exact: true })).toHaveCount(0)
  await category.selectOption('Галерея')
  await expect(page.getByRole('button', { name: 'Зелёный сад', exact: true }).last()).toBeVisible()
  await category.selectOption('Музей')
  await expect(page.getByRole('heading', { name: 'Места не найдены', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Сбросить фильтры', exact: true }).click()
  await expect(search).toHaveValue('')
  await expect(category).toHaveValue('')
  await expect(
    page.getByRole('button', { name: 'Исторический музей', exact: true }).last(),
  ).toBeVisible()
  await page.setViewportSize({ width: 375, height: 812 })
  await category.click()
  await page.getByRole('button', { name: 'Парк', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Зелёный парк', exact: true }).last()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
