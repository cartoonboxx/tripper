import { expect, test } from '@playwright/test'

test('a saved place is linked through an event and stays in the library after detaching', async ({
  page,
}) => {
  await page.goto('/trips/florence/plan')
  await page.getByRole('button', { name: 'Добавить событие', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Название/).fill('Прогулка в саду')
  await dialog.getByLabel('Место', { exact: true }).selectOption('p1')
  await dialog.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const events = JSON.parse(localStorage.getItem('tripper:events') || '[]')
        return events.find((event: { title: string }) => event.title === 'Прогулка в саду')?.placeId
      }),
    )
    .toBe('p1')
  await page.reload()
  await page.getByRole('heading', { name: 'Прогулка в саду', exact: true }).click()
  await dialog.getByRole('button', { name: 'Редактировать', exact: true }).click()
  await dialog.getByLabel('Место', { exact: true }).selectOption('')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const events = JSON.parse(localStorage.getItem('tripper:events') || '[]')
        return (
          events.find((event: { title: string }) => event.title === 'Прогулка в саду')?.placeId ??
          null
        )
      }),
    )
    .toBeNull()
  await page.goto('/places')
  await expect(page.getByText('Сады Боболи', { exact: true }).first()).toBeVisible()
})
