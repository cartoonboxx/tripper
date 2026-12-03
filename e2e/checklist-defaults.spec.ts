import { expect, test } from '@playwright/test'

for (const width of [1440, 900, 375, 320]) {
  test(`stock checklists are immediately editable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/checklists')
    await expect(page.locator('main aside').getByRole('button')).toHaveCount(width > 650 ? 11 : 10)
    await expect(page.getByRole('heading', { name: 'Шаблоны', exact: true })).toHaveCount(0)
    for (const tab of await page
      .locator('main aside button')
      .filter({ has: page.locator('small') })
      .all()) {
      const label = await tab.locator('span').boundingBox()
      const count = await tab.locator('small').boundingBox()
      const button = await tab.boundingBox()
      expect(label).not.toBeNull()
      expect(count).not.toBeNull()
      expect(button).not.toBeNull()
      expect(label!.x + label!.width).toBeLessThanOrEqual(count!.x)
      expect(count!.x + count!.width).toBeLessThanOrEqual(button!.x + button!.width)
    }
    await page.getByRole('button', { name: /^Отдых на море/ }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const swimsuit = page.getByRole('checkbox', { name: 'Купальник или плавки', exact: true })
    await swimsuit.check()
    await page.getByPlaceholder('Введите название пункта').fill('Маска для плавания')
    await page.getByPlaceholder('Введите название пункта').press('Enter')
    await expect(
      page.getByRole('checkbox', { name: 'Маска для плавания', exact: true }),
    ).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: /^Отдых на море/ }).click()
    await expect(swimsuit).toBeChecked()
    await expect(
      page.getByRole('checkbox', { name: 'Маска для плавания', exact: true }),
    ).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.goto('/trips/altai/checklists')
    await page.getByRole('button', { name: 'Прикрепить чек-лист', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Личный чек-лист').selectOption({ label: 'Отдых на море' })
    await dialog.getByRole('button', { name: 'Прикрепить', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(swimsuit).not.toBeChecked()
    await expect(
      page.getByRole('checkbox', { name: 'Маска для плавания', exact: true }),
    ).toBeVisible()
  })
}
