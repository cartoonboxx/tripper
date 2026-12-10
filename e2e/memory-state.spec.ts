import { expect, test } from '@playwright/test'

test('checklist buttons and forms remain while data changes are disabled', async ({ page }) => {
  await page.goto('/checklists')
  await page.getByRole('button', { name: /^Отдых на море/ }).click()
  const swimsuit = page.getByRole('checkbox', { name: 'Купальник или плавки', exact: true })
  await expect(swimsuit).toBeDisabled()
  await expect(page.getByPlaceholder('Введите название пункта')).toBeVisible()
  await page.getByRole('button', { name: 'Создать чек-лист', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('button[type=submit]')).toBeDisabled()
})

test('place form opens but saving and uploading are disabled', async ({ page }) => {
  await page.goto('/places')
  await page.getByRole('button', { name: 'Добавить место', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByPlaceholder('Например, сады Боболи').fill('Несохранённое место')
  await expect(dialog.locator('button[type=submit]')).toBeDisabled()
  await expect(dialog.locator('input[type=file]')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Несохранённое место', exact: true })).toHaveCount(
    0,
  )
})

test('trip creation form and settings actions remain visible but cannot save', async ({ page }) => {
  await page.goto('/dashboard')
  await page.getByRole('button', { name: 'Создать поездку', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('dialog').locator('button[type=submit]')).toBeDisabled()
  await page.goto('/settings')
  await expect(page.getByRole('button', { name: 'Сохранить изменения', exact: true })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Сохранить изменения', exact: true }),
  ).toBeDisabled()
})

test('schedule cards and edit buttons remain without local reordering', async ({ page }) => {
  await page.goto('/trips/florence/plan')
  await expect(page.getByRole('button', { name: 'Добавить событие', exact: true })).toBeVisible()
  const cards = page.locator('main article')
  const before = await cards.allTextContents()
  const first = await cards.first().boundingBox()
  const last = await cards.last().boundingBox()
  expect(first).not.toBeNull()
  expect(last).not.toBeNull()
  await page.mouse.move(first!.x + 5, first!.y + first!.height / 2)
  await page.mouse.down()
  await page.mouse.move(last!.x + 5, last!.y + last!.height / 2, { steps: 10 })
  await page.mouse.up()
  await expect(cards).toHaveText(before)
  await page.getByRole('button', { name: 'Добавить событие', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('dialog').locator('button[type=submit]')).toBeDisabled()
})
