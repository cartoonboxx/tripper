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
