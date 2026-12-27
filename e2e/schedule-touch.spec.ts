import { mockDashboardApi } from './fixtures/dashboard-api'
import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true })

test.beforeEach(async ({ page }) => {
  const startDate = '2099-01-01'
  await mockDashboardApi(page, {
    trips: [
      {
        id: 'trip',
        name: 'Рим',
        country: 'Италия',
        startDate,
        endDate: '2099-01-03',
        role: 'organizer',
        photo: '',
        notes: '',
      },
    ],
    'trips/trip/events': ['Первое событие', 'Второе событие'].map((title, index) => ({
      id: String(index),
      tripId: 'trip',
      title,
      startDate,
      endDate: startDate,
      startTime: `${10 + index * 2}:00:00`,
      endTime: `${11 + index * 2}:00:00`,
      description: '',
      photo: '',
    })),
  })
  await page.goto('/dashboard/trips/trip/plan')
})

test('a swipe before the hold scrolls the page without reordering or opening details', async ({
  page,
}) => {
  const cards = page.getByRole('article')
  const heading = cards.first().getByRole('heading', { level: 3 })
  await heading.scrollIntoViewIfNeeded()
  const source = (await heading.boundingBox())!
  const before = await page.evaluate(() => scrollY)
  const client = await page.context().newCDPSession(page)
  const x = source.x + source.width / 2
  const y = source.y + source.height / 2
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= 5; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - step * 25 }],
    })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before)
  await expect(cards.getByRole('heading', { level: 3 })).toHaveText([
    'Первое событие',
    'Второе событие',
  ])
  await expect(cards.first()).toHaveCSS('position', 'relative')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('holding a card keeps the drag active during a vertical swipe', async ({ page }) => {
  const card = page.getByRole('article').first()
  const heading = card.getByRole('heading', { level: 3 })
  await heading.scrollIntoViewIfNeeded()
  const bounds = (await heading.boundingBox())!
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await expect(card).toHaveCSS('position', 'fixed')
  const top = (await card.boundingBox())!.y
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x, y: y - 50 }],
  })
  await expect.poll(async () => (await card.boundingBox())!.y).toBeCloseTo(top - 50, 0)
  await expect(card).toHaveCSS('position', 'fixed')
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(card).toHaveCSS('position', 'relative')
})

test('holding the end time icon does not select it and tapping opens the clock', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Добавить событие', exact: true }).tap()
  const dialog = page.getByRole('dialog')
  const end = dialog.getByLabel(/^Окончание/)
  const icon = end.locator('..').locator('button svg')
  await expect(icon).toHaveCSS('user-select', 'none')
  await expect(end).not.toHaveCSS('user-select', 'none')
  await icon.scrollIntoViewIfNeeded()
  const bounds = (await icon.boundingBox())!
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }],
  })
  await page.waitForTimeout(650)
  expect(await page.evaluate(() => window.getSelection()?.isCollapsed)).toBe(true)
  await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  await icon.tap()
  await expect(page.getByRole('button', { name: 'Готово', exact: true })).toBeVisible()
})

test('tapping the time or padding opens the event drawer', async ({ page }) => {
  const card = page.getByRole('article').first()
  const drawer = page.getByRole('dialog')
  const time = card.getByText('10:00 – 11:00', { exact: true })
  const place = card.getByText('Место не указано')
  await expect(time).toBeVisible()
  expect((await time.boundingBox())!.y).toBeGreaterThan((await place.boundingBox())!.y)
  await time.tap()
  await expect(drawer.getByRole('heading', { name: 'Первое событие' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await card.tap({ position: { x: 8, y: 8 } })
  await expect(drawer.getByText('Детали и заметки')).toBeVisible()
})
