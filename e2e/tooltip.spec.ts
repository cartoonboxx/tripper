import { test, expect } from '@playwright/test'

test('tooltip supports hover, focus, Escape and all positions', async ({ page }) => {
  for (const [position, text] of [
    ['bottom', 'Подсказка снизу'],
    ['top', 'Подсказка сверху'],
    ['left', 'Подсказка слева'],
    ['right', 'Подсказка справа'],
  ]) {
    await page.goto('/ui-kit')
    await page.mouse.move(0, 0)
    const trigger = page.getByRole('button', { name: `Tooltip ${position}`, exact: true })
    const panel = page.getByText(text!, { exact: true })
    await expect(panel).toBeHidden()
    await trigger.hover()
    await expect(panel).toBeVisible()
    const anchor = (await trigger.boundingBox())!
    const bounds = (await panel.boundingBox())!
    if (position === 'bottom') expect(bounds.y).toBeGreaterThan(anchor.y + anchor.height)
    if (position === 'top') expect(bounds.y + bounds.height).toBeLessThan(anchor.y)
    if (position === 'left') expect(bounds.x + bounds.width).toBeLessThan(anchor.x)
    if (position === 'right') expect(bounds.x).toBeGreaterThan(anchor.x + anchor.width)
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await page.mouse.move(0, 0)
    await trigger.focus()
    await expect(panel).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(panel).toBeHidden()
  }
})
