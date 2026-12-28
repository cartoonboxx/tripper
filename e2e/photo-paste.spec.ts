import { expect, test } from '@playwright/test'
import { mockDashboardApi } from './fixtures/dashboard-api'

for (const [path, opener, preview] of [
  ['/dashboard/places', 'Добавить место', 'Выбранное фото места'],
  ['/dashboard/ui-kit', 'EventForm — событие', 'Фото события'],
] as const) {
  test(`pastes and replaces a photo in ${opener}`, async ({ page }) => {
    await mockDashboardApi(page, {
      trips: [
        {
          id: 'trip',
          name: 'Рим',
          role: 'organizer',
          startDate: '2099-01-01',
          endDate: '2099-01-03',
        },
      ],
      'auth/csrf': { token: 'csrf' },
    })
    let uploads = 0
    await page.route('**/api/v1/media', async (route) => {
      const headers = {
        'Access-Control-Allow-Origin': route.request().headers().origin || 'http://localhost:5173',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      uploads++
      await route.fulfill({ headers, json: { data: { photo: `/photos/${uploads}.webp` } } })
    })
    await page.addInitScript(() => {
      const photo = new Blob(['image'], { type: 'image/png' })
      Object.defineProperty(navigator, 'clipboard', {
        value: { read: async () => [{ types: [photo.type], getType: async () => photo }] },
      })
    })
    await page.goto(path)
    await page.getByRole('button', { name: opener, exact: true }).first().click()
    const dialog = page.getByRole('dialog')
    const name = dialog.getByLabel(/^Название/).first()
    await name.fill('Рим')
    const textAllowed = await name.evaluate((input) => {
      const text = new DataTransfer()
      text.setData('text/plain', 'Текст')
      const photo = new DataTransfer()
      photo.items.add(new File(['image'], 'photo.png', { type: 'image/png' }))
      // Firefox drops files passed to the synthetic ClipboardEvent constructor.
      function paste(data: DataTransfer) {
        const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
        Object.defineProperty(event, 'clipboardData', { value: data })
        return input.dispatchEvent(event)
      }
      const allowed = paste(text)
      paste(photo)
      return allowed
    })
    expect(textAllowed).toBe(true)
    const image = dialog.getByRole('img', { name: preview })
    await expect(image).toHaveAttribute('src', /photos\/1\.webp$/)
    await dialog.getByRole('button', { name: 'Вставить фото из буфера' }).click()
    await expect(image).toHaveAttribute('src', /photos\/2\.webp$/)
    await expect(name).toHaveValue('Рим')
    expect(uploads).toBe(2)
  })
}
