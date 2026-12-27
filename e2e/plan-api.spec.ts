import { expect, test, type Page } from '@playwright/test'

for (const width of [1440, 390]) {
  test(`plan API creates, edits, reorders and deletes events at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 })
    let viewer = false
    let rejectDelete = true
    let events: Record<string, unknown>[] = []
    let savedCost = false
    const writes: string[] = []
    await page.route('**/api/v1/**', async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname.replace('/api/v1/', '')
      const method = request.method()
      const headers = {
        'Access-Control-Allow-Origin': 'http://localhost:5173',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      }
      if (method === 'OPTIONS') {
        await route.fulfill({ status: 204, headers })
        return
      }
      if (path === 'auth/csrf') {
        await route.fulfill({ json: { data: { token: 'csrf' } }, headers })
        return
      }
      if (path === 'users/me') {
        await route.fulfill({
          json: {
            data: { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#e9dfcf' },
          },
          headers,
        })
        return
      }
      if (path.endsWith('/cost-estimate')) {
        if (method === 'POST') savedCost = true
        if (!savedCost) {
          await route.fulfill({ status: 404, json: { message: 'Нет расчёта' }, headers })
          return
        }
        await route.fulfill({
          json: {
            data: {
              calculatedAt: '2099-01-01T12:00:00Z',
              isCurrent: true,
              costs: [{ eventId: 'first', amount: '120.50' }],
            },
          },
          headers,
        })
        return
      }
      if (method !== 'GET') {
        writes.push(`${method} ${path}`)
        const body = method === 'DELETE' ? {} : (request.postDataJSON() as Record<string, unknown>)
        if (method === 'POST') {
          const event = { ...body, id: events.length ? 'second' : 'first', tripId: 'trip' }
          events.push(event)
          await route.fulfill({ status: 201, json: { data: event }, headers })
          return
        }
        if (method === 'PATCH') {
          const index = events.findIndex((event) => path.endsWith(`/${event.id}`))
          events[index] = { ...events[index], ...body }
          await route.fulfill({ json: { data: events[index] }, headers })
          return
        }
        if (method === 'PUT') {
          const slots = events.map((event) => ({
            startTime: event.startTime,
            endTime: event.endTime,
          }))
          events = (body.eventIds as string[]).map((id, index) => ({
            ...events.find((event) => event.id === id),
            ...slots[index],
          }))
          await route.fulfill({ json: { data: events }, headers })
          return
        }
        if (rejectDelete) {
          await route.fulfill({ status: 500, json: { message: 'Не удалось удалить' }, headers })
          return
        }
        events = events.filter((event) => !path.endsWith(`/${event.id}`))
        await route.fulfill({ status: 204, headers })
        return
      }
      const data: Record<string, unknown[]> = {
        trips: [
          {
            id: 'trip',
            name: 'Рим',
            country: 'Италия',
            startDate: '2099-01-01',
            endDate: '2099-01-03',
            photo: '',
            notes: '',
            role: viewer ? 'viewer' : 'organizer',
          },
        ],
        'trips/trip/events': events,
      }
      await route.fulfill({ json: { data: data[path] ?? [], meta: { nextCursor: null } }, headers })
    })
    await page.goto('/dashboard/trips/trip/plan')
    await expect(page.getByRole('heading', { name: 'День 1', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Добавить событие', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel(/^Название/).fill('Музей')
    await dialog.getByRole('button', { name: 'Добавить', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Музей', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Добавить событие', exact: true }).click()
    await dialog.getByLabel(/^Название/).fill('Прогулка')
    await dialog.getByLabel(/^Начало/).fill('12:00')
    await dialog.getByRole('button', { name: 'Добавить', exact: true }).click()
    const cards = page.locator('article')
    await expect(cards).toHaveCount(2)
    await clickEventAction(page, 'edit')
    await dialog.getByLabel(/^Название/).fill('Музей и выставка')
    await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(cards.first()).toContainText('Музей и выставка')
    await cards.first().getByRole('heading').hover()
    await expect(page.getByRole('button', { name: 'Раньше', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Позже', exact: true })).toHaveCount(0)
    const source = (await cards.first().getByRole('heading').boundingBox())!
    const target = (await cards.last().boundingBox())!
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
    await page.mouse.down()
    await expect(cards.first()).toHaveCSS('position', 'fixed')
    await page.mouse.move(source.x + source.width / 2, target.y + target.height * 0.9, {
      steps: 10,
    })
    await expect(cards.first()).toContainText('Прогулка')
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(cards.first()).toContainText('Музей и выставка')
    expect(writes.filter((write) => write.startsWith('PUT '))).toEqual([])
    await cards.first().getByRole('heading').hover()
    await page.mouse.down()
    await expect(cards.first()).toHaveCSS('position', 'fixed')
    await page.mouse.move(source.x + source.width / 2, target.y + target.height * 0.9, {
      steps: 10,
    })
    await page.mouse.up()
    await expect(cards.first()).toContainText('Прогулка')
    await page.screenshot({ path: testInfo.outputPath('plan.png'), fullPage: true })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    await page.getByRole('button', { name: 'Стоимость', exact: true }).click()
    await page.getByRole('button', { name: 'Рассчитать стоимость', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Обновить расчёт', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await clickEventAction(page, 'delete')
    await dialog.getByRole('button', { name: 'Удалить', exact: true }).click()
    await expect(dialog.getByText('Не удалось удалить', { exact: true })).toBeVisible()
    await expect(cards).toHaveCount(2)
    rejectDelete = false
    await dialog.getByRole('button', { name: 'Удалить', exact: true }).click()
    await expect(cards).toHaveCount(1)
    expect(writes).toEqual(
      expect.arrayContaining([
        'POST trips/trip/events',
        'PATCH trips/trip/events/first',
        'PUT trips/trip/days/2099-01-01/event-order',
        'DELETE trips/trip/events/second',
      ]),
    )
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Музей и выставка', exact: true })).toBeVisible()
    viewer = true
    await page.reload()
    await expect(page.getByRole('button', { name: 'Добавить событие', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Изменить', exact: true })).toHaveCount(0)
  })
}

async function clickEventAction(page: Page, action: 'edit' | 'delete') {
  const card = page.getByRole('article').first()
  const button = card.locator('button').nth(action === 'edit' ? 1 : 2)
  if (await button.isVisible()) {
    await button.click()
    return
  }
  await card.click({ position: { x: 8, y: 8 } })
  const footer = page.getByRole('dialog').locator('footer')
  if (action === 'edit') await footer.getByRole('button', { name: 'Редактировать' }).click()
  else await footer.getByRole('button').last().click()
}
