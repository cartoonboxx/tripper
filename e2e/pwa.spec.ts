import { expect, test } from '@playwright/test'
import { mockChecklistsApi } from './fixtures/checklists-api'

test('installs the shell and replays checklist changes after offline reload', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(!process.env.CI || browserName !== 'chromium', 'Requires the production service worker')
  const state = await mockChecklistsApi(page, [
    {
      id: 'one',
      title: 'Документы',
      tripId: null,
      items: [{ id: 'two', title: 'Паспорт', checked: false, position: 0 }],
    },
  ])
  await page.goto('/dashboard/checklists')
  const item = page.getByRole('checkbox', { name: 'Паспорт', exact: true })
  await expect(item).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect(item).toBeEnabled()
  await context.setOffline(true)
  await expect(page.getByText('Вы офлайн.')).toBeVisible()
  await item.click()
  await expect(item).toBeChecked()
  await expect(page.getByText(/ожидают синхронизации/)).toBeVisible()
  expect(state.writes).toEqual([])
  await page.reload()
  await expect(item).toBeChecked()
  await page.goto('/dashboard/trips/trip/plan')
  await expect(page.getByRole('heading', { name: 'Рим', exact: true })).toBeVisible()
  await context.setOffline(false)
  await expect.poll(() => state.lists[0]?.items[0]?.checked).toBe(true)
  await expect(page.getByText(/ожидают синхронизации/)).toHaveCount(0)
  await page.goto('/dashboard/settings')
  await expect(page.getByRole('heading', { name: 'Личный профиль' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Приложение Tripper' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Установить приложение' })).toHaveCount(0)
})
