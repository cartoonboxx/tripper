import { expect, test, type Page } from '@playwright/test'
import { mockMapbox, openPicker, picker, addressMapButton } from './fixtures/mapbox'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('touch gestures keep the map dialog open and its footer visible', async ({ page }) => {
  await mockMapbox(page)
  await openPicker(page)
  const dialog = picker(page)
  const close = dialog.getByRole('button', { name: 'Закрыть карту' })
  const header = dialog.locator('header')
  await expect(header.getByRole('button')).toHaveCount(1)
  expect(await header.boundingBox()).toEqual(await close.boundingBox())
  const bounds = (await dialog.locator('.mapboxgl-canvas').boundingBox())!
  const client = await page.context().newCDPSession(page)
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= 8; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x - step * 5, y: y + step * 12 }],
    })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByRole('button', { name: 'Сохранить адрес', exact: true }),
  ).toBeInViewport()
  await close.tap()
  await expect(addressMapButton(page)).toBeVisible()
})

test('the address sheet slides over a fixed map and restores the search', async ({ page }) => {
  await mockMapbox(page)
  await openPicker(page)
  const dialog = picker(page)
  const canvas = dialog.locator('.mapboxgl-canvas')
  const bounds = await canvas.boundingBox()
  expect(bounds).toEqual({ x: 0, y: 0, width: 390, height: 844 })
  const search = dialog.getByLabel('Поиск адреса')
  await search.fill('Ораниенбаум')
  const changes = await canvas.evaluateHandle((element) => {
    const mutations: MutationRecord[] = []
    const observer = new MutationObserver((records) => mutations.push(...records))
    observer.observe(element, { attributes: true, attributeFilter: ['width', 'height'] })
    return { observer, mutations }
  })
  await swipeHandle(page, 60)
  await expect(search).toBeHidden()
  await expect(dialog.getByRole('button', { name: 'Развернуть панель адреса' })).toBeInViewport()
  expect(await canvas.boundingBox()).toEqual(bounds)
  await swipeHandle(page, -60)
  await expect(search).toBeVisible()
  await expect(search).toHaveValue('Ораниенбаум')
  await dialog.evaluate(async (element) => {
    await Promise.all(
      element
        .getAnimations({ subtree: true })
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished),
    )
  })
  expect(await canvas.boundingBox()).toEqual(bounds)
  expect(
    await changes.evaluate(({ observer, mutations }) => {
      observer.disconnect()
      return mutations.length
    }),
  ).toBe(0)
})

async function swipeHandle(page: Page, distance: number) {
  const client = await page.context().newCDPSession(page)

  const handle = picker(page).getByRole('button', { name: /панель адреса/ })
  const bounds = (await handle.boundingBox())!
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x, y: y + distance }],
  })
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
