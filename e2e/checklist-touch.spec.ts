import { expect, test } from '@playwright/test'
import { mockChecklistsApi } from './fixtures/checklists-api'

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true })

test.beforeEach(async ({ page }) => {
  await mockChecklistsApi(page, [
    {
      id: 'touch',
      title: 'Сборы',
      tripId: null,
      items: ['Паспорт', 'Билеты', 'Зарядка'].map((title, position) => ({
        id: `touch-${position}`,
        title,
        checked: position === 0,
        position,
      })),
    },
  ])
  await page.goto('/dashboard/checklists')
})

for (const area of ['handle', 'label'] as const) {
  test(`holding the item ${area} reorders without toggling the checkbox`, async ({ page }) => {
    const handles = page.getByRole('button', { name: /^Переместить/ })
    const targets = { handle: handles.first(), label: page.getByText('Паспорт', { exact: true }) }
    const source = (await targets[area].boundingBox())!
    const target = (await handles.last().boundingBox())!
    const row = page.getByRole('button', { name: 'Переместить Паспорт', exact: true }).locator('..')
    const client = await page.context().newCDPSession(page)
    const x = source.x + source.width / 2
    const y = source.y + source.height / 2
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await expect(row).toHaveCSS('position', 'fixed')
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: target.y + target.height }],
    })
    await expect(handles.last()).toHaveText('Переместить Паспорт')
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(row).toHaveCSS('position', 'relative')
    await expect(
      page.getByRole('button', { name: 'Переместить Паспорт', exact: true }),
    ).toBeEnabled()
    await page.reload()
    await expect(handles).toHaveText([
      'Переместить Билеты',
      'Переместить Зарядка',
      'Переместить Паспорт',
    ])
    await expect(page.getByRole('checkbox', { name: 'Паспорт', exact: true })).toBeChecked()
  })
}

test('swiping a checklist item before the hold scrolls the page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 480 })
  const label = page.getByText('Паспорт', { exact: true })
  await label.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  const bounds = (await label.boundingBox())!
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  const before = await page.evaluate(() => scrollY)
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= 5; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - step * 16 }],
    })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before)
  await expect(page.getByRole('checkbox').first()).toBeChecked()
  await expect(page.getByRole('button', { name: /^Переместить/ }).first()).toHaveText(
    'Переместить Паспорт',
  )
})

test('holding a row near the edge scrolls only after the pointer moves', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 480 })
  const handle = page.getByRole('button', { name: 'Переместить Паспорт' })
  await handle.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 50))
  const bounds = (await handle.boundingBox())!
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(0)
  const client = await page.context().newCDPSession(page)
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await expect(handle.locator('..')).toHaveCSS('position', 'fixed')
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  expect(await page.evaluate(() => scrollY)).toBe(before)
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x, y: y - 25 }],
  })
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(before)
  await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
})
