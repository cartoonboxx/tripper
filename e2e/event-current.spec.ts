import { expect, test } from '@playwright/test'
import { mockDashboardApi } from './fixtures/dashboard-api'

test.use({ timezoneId: 'Europe/Moscow', viewport: { width: 390, height: 844 } })

test('marks only ongoing events and updates the label across midnight', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-27T23:58:10+03:00') })
  const startDate = '2026-12-27'
  const endDate = '2026-12-28'
  await mockDashboardApi(page, {
    trips: [{ id: 'trip', name: 'Рим', role: 'viewer', startDate, endDate }],
    'trips/trip/events': [
      {
        id: '1',
        tripId: 'trip',
        title: 'В парк',
        startDate,
        endDate: startDate,
        startTime: '23:00',
        endTime: '23:59',
      },
      {
        id: '2',
        tripId: 'trip',
        title: 'В отель',
        startDate,
        endDate,
        startTime: '23:59',
        endTime: '00:01',
      },
    ],
  })
  await page.goto('/dashboard/trips/trip/plan')
  const current = page.getByRole('article').filter({ hasText: 'Сейчас' })
  await expect(current).toContainText('В парк')
  await page.clock.fastForward(60000)
  await expect(current).toContainText('В отель')
  await page.clock.fastForward(60000)
  await expect(current).toContainText('В отель')
  await page.clock.fastForward(60000)
  await expect(current).toHaveCount(0)
})

test('opens the current trip day and keeps the selected tab visible on mobile', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-28T00:15:00+03:00'))
  await mockDashboardApi(page, {
    trips: [
      {
        id: 'trip',
        name: 'Рим',
        role: 'viewer',
        startDate: '2026-12-21',
        endDate: '2026-12-31',
      },
    ],
  })
  await page.goto('/dashboard/trips/trip/plan')
  const day = page.getByRole('heading', { name: 'День 8', exact: true })
  await expect(day).toBeVisible()
  await expect(page.getByRole('button', { name: /^День 8\b/ })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: /^День 7\b/ }).click()
  await expect(page.getByRole('heading', { name: 'День 7', exact: true })).toBeVisible()
  await page.reload()
  await expect(day).toBeVisible()
})
