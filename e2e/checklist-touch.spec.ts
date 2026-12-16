import { expect, test } from '@playwright/test'
import { mockChecklistsApi } from './fixtures/checklists-api'

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true })

test('a held handle reorders items with a native touch gesture', async ({ page }) => {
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
  const handles = page.getByRole('button', { name: /^Переместить/ })
  const source = (await handles.first().boundingBox())!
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
  await expect(page.getByRole('button', { name: 'Переместить Паспорт', exact: true })).toBeEnabled()
  await page.reload()
  await expect(handles).toHaveText([
    'Переместить Билеты',
    'Переместить Зарядка',
    'Переместить Паспорт',
  ])
  await expect(page.getByRole('checkbox', { name: 'Паспорт', exact: true })).toBeChecked()
})
