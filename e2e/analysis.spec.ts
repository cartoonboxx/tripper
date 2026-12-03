import { expect, test } from '@playwright/test'
import type { DayAnalysisInput } from '../src/types/analysis.types'

async function seed(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('tripper:ai-test-seeded')) return
    localStorage.setItem('tripper:ai-test-seeded', 'true')
    localStorage.setItem(
      'tripper:trips',
      JSON.stringify([
        {
          id: 'florence',
          name: 'Флоренция',
          country: 'Италия',
          start: '2027-05-01',
          end: '2027-05-03',
          image: '',
          status: 'upcoming',
          archived: false,
          notes: '',
          role: 'organizer',
        },
      ]),
    )
    localStorage.setItem(
      'tripper:events',
      JSON.stringify([
        {
          id: 'ai-e1',
          tripId: 'florence',
          day: '2027-05-01',
          title: 'Первый музей',
          start: '10:00',
          end: '11:00',
          place: '',
          description: '',
          image: '',
        },
        {
          id: 'ai-e2',
          tripId: 'florence',
          day: '2027-05-02',
          title: 'Второй музей',
          start: '10:00',
          end: '11:00',
          place: '',
          description: '',
          image: '',
        },
      ]),
    )
  })
}

function report(input: DayAnalysisInput) {
  return {
    summary: `Отчёт за ${input.date}`,
    pace: 'balanced',
    recommendations: ['Оставьте время на отдых.'],
    costs: input.events.map((event) => ({
      eventId: event.id,
      amount: 1000,
      note: 'Примерный входной билет.',
    })),
    assumptions: ['Оценка на одного взрослого в рублях.'],
  }
}

test('cost drawer keeps the schedule compact and caches calculations', async ({ page }) => {
  await seed(page)
  const requests: string[] = []
  await page.route('**/api/ai/day-analysis', async (route) => {
    const input = route.request().postDataJSON() as DayAnalysisInput
    requests.push(input.date)
    await route.fulfill({ json: report(input) })
  })
  await page.goto('/trips/florence/plan')
  await expect(page.getByRole('button', { name: 'Рассчитать стоимость', exact: true })).toHaveCount(
    0,
  )
  await page.getByRole('button', { name: 'Стоимость', exact: true }).click()
  const drawer = page.getByRole('dialog')
  await drawer.getByRole('button', { name: 'Рассчитать стоимость', exact: true }).click()
  await expect(drawer.getByText('Второй музей', { exact: true })).toBeVisible()
  expect(requests).toEqual(['2027-05-02'])
  await drawer.getByRole('button', { name: 'Вся поездка', exact: true }).click()
  await drawer.getByRole('button', { name: 'Рассчитать стоимость', exact: true }).click()
  await expect(drawer.getByText('Итого по плану').locator('..')).toContainText(/2\s*000/)
  await expect(drawer.getByText('Оставьте время на отдых.')).toHaveCount(0)
  await expect(drawer.getByText('Сбалансированный день')).toHaveCount(0)
  await expect(drawer.getByText('Примерный входной билет.')).toHaveCount(0)
  await expect(drawer.getByText(/Отчёт за/)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /≈.*1.*000/ })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /≈.*1.*000/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Обновить расчёт' }).click()
  await expect(page.getByRole('button', { name: 'Обновить расчёт' })).toBeEnabled()
  expect(requests).toEqual(['2027-05-02', '2027-05-01'])
})

test('failed costs can be retried on mobile without horizontal overflow', async ({ page }) => {
  await seed(page)
  await page.setViewportSize({ width: 360, height: 780 })
  let fail = true
  await page.route('**/api/ai/day-analysis', async (route) => {
    if (fail) {
      await route.fulfill({ status: 429, json: { error: 'Достигнут лимит Cloudflare.' } })
      return
    }
    await route.fulfill({ json: report(route.request().postDataJSON()) })
  })
  await page.goto('/trips/florence/plan')
  await page.getByRole('button', { name: 'Стоимость', exact: true }).click()
  const drawer = page.getByRole('dialog')
  await drawer.getByRole('button', { name: 'Рассчитать стоимость', exact: true }).click()
  await expect(drawer.getByText('Достигнут лимит Cloudflare.')).toBeVisible()
  fail = false
  await drawer.getByRole('button', { name: 'Рассчитать стоимость', exact: true }).click()
  await expect(drawer.getByText('За день').locator('..')).toContainText(/1\s*000/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
