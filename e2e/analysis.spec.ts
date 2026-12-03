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

test('budget persists and only the changed day is recalculated', async ({ page }) => {
  await seed(page)
  const requests: string[] = []
  await page.route('**/api/ai/day-analysis', async (route) => {
    const input = route.request().postDataJSON() as DayAnalysisInput
    requests.push(input.date)
    await route.fulfill({ json: report(input) })
  })
  await page.goto('/trips/florence/plan')
  const calculate = page.getByRole('button', { name: 'Рассчитать стоимость', exact: true })
  await calculate.click()
  await expect(page.getByText('Итого по плану', { exact: true })).toBeVisible()
  const total = page.getByText('Итого по плану', { exact: true }).locator('..')
  await expect(total).toContainText(/2\s*000/)
  expect(requests.sort()).toEqual(['2027-05-01', '2027-05-02'])
  await calculate.click()
  await expect(calculate).toBeEnabled()
  expect(requests).toHaveLength(2)
  await page.reload()
  await calculate.click()
  await expect(total).toContainText(/2\s*000/)
  expect(requests).toHaveLength(2)
  await page.getByRole('button', { name: 'Добавить событие', exact: true }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Название', { exact: false }).fill('Ещё один музей')
  await form.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(page.getByText(/План изменился/)).toBeVisible()
  await expect(page.getByText('Промежуточный итог', { exact: false })).toBeVisible()
  expect(requests).toHaveLength(2)
  await calculate.click()
  await expect(total).toContainText(/3\s*000/)
  expect(requests).toEqual(['2027-05-01', '2027-05-02', '2027-05-02'])
  await page.getByRole('button', { name: 'Анализ всех дней', exact: true }).click()
  const drawer = page.getByRole('dialog')
  await expect(drawer.getByRole('heading', { name: 'Анализ плана', exact: true })).toBeVisible()
  await expect(drawer.getByText('Оставьте время на отдых.')).toHaveCount(2)
  expect(requests).toHaveLength(3)
})

test('individual analysis and partial provider failures can be retried', async ({ page }) => {
  await seed(page)
  const requests: string[] = []
  let fail = true
  await page.route('**/api/ai/day-analysis', async (route) => {
    const input = route.request().postDataJSON() as DayAnalysisInput
    requests.push(input.date)
    if (input.date === '2027-05-01' && fail) {
      await route.fulfill({ status: 429, json: { error: 'Достигнут лимит Cloudflare.' } })
      return
    }
    await route.fulfill({ json: report(input) })
  })
  await page.goto('/trips/florence/plan')
  await page.getByRole('button', { name: 'Анализ дня', exact: true }).click()
  await expect(page.getByRole('dialog').getByText('Отчёт за 2027-05-02')).toBeVisible()
  expect(requests).toEqual(['2027-05-02'])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const calculate = page.getByRole('button', { name: 'Рассчитать стоимость', exact: true })
  await calculate.click()
  await expect(page.getByText('Достигнут лимит Cloudflare.')).toBeVisible()
  await expect(page.getByText(/Промежуточный итог/)).toBeVisible()
  fail = false
  await calculate.click()
  await expect(page.getByText('Итого по плану', { exact: true }).locator('..')).toContainText(
    /2\s*000/,
  )
  expect(requests).toEqual(['2027-05-02', '2027-05-01', '2027-05-01'])
})

test('analysis controls and report fit a mobile viewport', async ({ page }) => {
  await seed(page)
  await page.setViewportSize({ width: 360, height: 780 })
  await page.route('**/api/ai/day-analysis', async (route) => {
    await route.fulfill({ json: report(route.request().postDataJSON()) })
  })
  await page.goto('/trips/florence/plan')
  await page.getByRole('button', { name: 'Рассчитать стоимость', exact: true }).click()
  await expect(page.getByText('Итого по плану', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Подробности и допущения по дням' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
