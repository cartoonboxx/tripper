import { expect, test } from '@playwright/test'
import { mockChecklistsApi } from './fixtures/checklists-api'

for (const width of [1440, 390]) {
  test(`persists checklist and item CRUD and trip copies at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await mockChecklistsApi(page)
    state.fail = 'POST checklists'
    await page.goto('/dashboard/checklists')
    await page.getByRole('button', { name: 'Создать чек-лист', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel(/^Название/).fill('Документы')
    await dialog.getByRole('button', { name: 'Создать', exact: true }).click()
    await expect(dialog.getByText('Не удалось сохранить изменения', { exact: true })).toBeVisible()
    await expect(dialog.getByLabel(/^Название/)).toHaveValue('Документы')
    await dialog.getByRole('button', { name: 'Создать', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    const add = page.getByPlaceholder('Введите название пункта')
    await add.fill('Паспорт')
    await add.press('Enter')
    await expect(page.getByRole('checkbox', { name: 'Паспорт', exact: true })).toBeVisible()
    await expect(add).toBeEnabled()
    await add.fill('Билеты')
    await add.press('Enter')
    const passport = page.getByRole('checkbox', { name: 'Паспорт', exact: true })
    await expect(passport).toBeEnabled()
    state.fail = `PATCH checklists/${state.lists[0]!.id}/items/${state.lists[0]!.items[0]!.id}`
    await passport.click()
    await expect(page.getByText('Не удалось сохранить изменения', { exact: true })).toBeVisible()
    await expect(passport).not.toBeChecked()
    await expect(passport).toBeEnabled()
    await passport.check()
    await expect(passport).toBeEnabled()
    await page.reload()
    await expect(passport).toBeChecked()
    const row = page.locator('[class*="checklistItem"]').filter({ has: passport })
    await row.getByRole('button').nth(1).click()
    await dialog.getByLabel(/^Название пункта/).fill('Загранпаспорт')
    await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    const actions = page.locator('[class*="headerButtons"]')
    await actions.getByRole('button').nth(1).click()
    await dialog.getByLabel(/^Название/).fill('В дорогу')
    await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'В дорогу', exact: true })).toBeVisible()
    await actions.getByRole('button', { name: 'В поездку', exact: true }).click()
    await dialog.getByRole('button', { name: 'Добавить', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await page.goto('/dashboard/trips/trip/checklists')
    await expect(page.getByRole('heading', { name: 'В дорогу', exact: true })).toBeVisible()
    await expect(
      page.getByRole('checkbox', { name: 'Загранпаспорт', exact: true }),
    ).not.toBeChecked()
    await page.getByRole('button', { name: 'Прикрепить чек-лист', exact: true }).click()
    await dialog.getByRole('button', { name: 'Прикрепить', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    expect(state.lists.filter((list) => list.tripId === 'trip')).toHaveLength(2)
    await page.getByRole('button', { name: 'Создать чек-лист', exact: true }).click()
    await dialog.getByLabel(/^Название/).fill('Перед выездом')
    await dialog.getByRole('button', { name: 'Создать', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Перед выездом', exact: true })).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: /^Перед выездом/ }).click()
    await expect(page.getByRole('heading', { name: 'Перед выездом', exact: true })).toBeVisible()
    await page.goto('/dashboard/checklists')
    await expect(page.getByRole('checkbox', { name: 'Загранпаспорт', exact: true })).toBeChecked()
    const passportRow = page
      .locator('[class*="checklistItem"]')
      .filter({ has: page.getByRole('checkbox', { name: 'Загранпаспорт', exact: true }) })
    await passportRow.getByRole('button').last().click()
    await expect(page.getByRole('checkbox', { name: 'Загранпаспорт', exact: true })).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('checkbox', { name: 'Загранпаспорт', exact: true })).toHaveCount(0)
    await actions.getByRole('button').last().click()
    await dialog.getByRole('button', { name: 'Удалить', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Ничего не забыть', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Ничего не забыть', exact: true })).toBeVisible()
    expect(state.lists.filter((list) => list.tripId === 'trip')).toHaveLength(3)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  test(`persists drag order, rolls back failures and supports Escape and keyboard at ${width}px`, async ({
    page,
  }) => {
    const state = await mockChecklistsApi(page, [
      {
        id: 'personal',
        tripId: null,
        title: 'Сборы',
        items: ['Паспорт', 'Билеты', 'Зарядка'].map((title, position) => ({
          id: `item-${position}`,
          title,
          position,
          checked: position === 0,
        })),
      },
    ])
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dashboard/checklists')
    const handles = page.getByRole('button', { name: /^Переместить/ })
    const first = page.getByRole('button', { name: 'Переместить Паспорт', exact: true })
    const row = first.locator('..')
    state.fail = 'PUT checklists/personal/item-order'
    let source = (await first.boundingBox())!
    let target = (await handles.last().boundingBox())!
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
    await page.mouse.down()
    await expect(row).toHaveCSS('position', 'fixed')
    await page.mouse.move(source.x + source.width / 2, target.y + target.height, { steps: 10 })
    await expect(handles.last()).toHaveText('Переместить Паспорт')
    await page.mouse.up()
    await expect(page.getByText('Не удалось сохранить изменения', { exact: true })).toBeVisible()
    await expect(handles.first()).toHaveText('Переместить Паспорт')
    await expect(row.locator('..')).toHaveCSS('transform', 'none')
    source = (await first.boundingBox())!
    target = (await handles.last().boundingBox())!
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
    await page.mouse.down()
    await expect(row).toHaveCSS('position', 'fixed')
    await page.mouse.move(source.x + source.width / 2, target.y + target.height, { steps: 10 })
    await expect(handles.last()).toHaveText('Переместить Паспорт')
    await page.mouse.up()
    await expect(first).toBeEnabled()
    await page.reload()
    await expect(handles).toHaveText([
      'Переместить Билеты',
      'Переместить Зарядка',
      'Переместить Паспорт',
    ])
    await expect(page.getByRole('checkbox', { name: 'Паспорт', exact: true })).toBeChecked()
    const count = state.writes.length
    source = (await first.boundingBox())!
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
    await page.mouse.down()
    await expect(row).toHaveCSS('position', 'fixed')
    await page.keyboard.press('Escape')
    await page.mouse.up()
    expect(state.writes).toHaveLength(count)
    await first.focus()
    await first.press('ArrowUp')
    await expect(first).toBeEnabled()
    await page.reload()
    await expect(handles).toHaveText([
      'Переместить Билеты',
      'Переместить Паспорт',
      'Переместить Зарядка',
    ])
  })
}
