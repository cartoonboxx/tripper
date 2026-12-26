import { expect, test } from '@playwright/test'
import { mockDashboardApi } from './fixtures/dashboard-api'

for (const width of [320, 375, 1440]) {
  test(`trip edit button opens the form at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await mockDashboardApi(page, {
      trips: [
        {
          id: 'trip',
          name: 'Рим',
          country: 'Италия',
          startDate: '2099-01-01',
          endDate: '2099-01-03',
          role: 'organizer',
          photo: '',
          notes: '',
        },
      ],
    })
    await page.goto('/dashboard/trips/trip/plan')
    const edit = page.getByRole('button', { name: 'Редактировать поездку', exact: true })
    const cover = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Рим', exact: true }) })
    await expect(edit).toHaveCount(1)
    await expect(cover.getByRole('button', { name: 'Редактировать поездку' })).toHaveCount(
      width <= 600 ? 1 : 0,
    )
    await edit.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByLabel(/^Название поездки/)).toHaveValue('Рим')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(edit).toBeFocused()
  })
}
