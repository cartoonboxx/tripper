import { expect, test, type Page } from '@playwright/test'

const token = 'a'.repeat(64)
const path = '/join/' + token
const url = 'http://localhost:5173' + path

async function mockInvitations(page: Page, organizer = false) {
  let authenticated = organizer
  let joined = organizer
  let revoked = false
  const trip = {
    id: 'trip',
    name: 'Рим',
    country: 'Италия',
    startDate: '2099-01-01',
    endDate: '2099-01-03',
    photo: null,
    notes: '',
    role: organizer ? 'organizer' : 'viewer',
  }
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const endpoint = new URL(request.url()).pathname.replace('/api/v1/', '')
    const headers = {
      'Access-Control-Allow-Origin': new URL(page.url()).origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    let data: unknown = []
    if (endpoint === 'auth/csrf') data = { token: 'csrf' }
    if (endpoint === 'auth/login' || endpoint === 'auth/registration') authenticated = true
    if (endpoint === 'users/me') {
      if (!authenticated) return route.fulfill({ status: 401, headers, json: {} })
      data = { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#eee' }
    }
    if (endpoint === 'trips' && joined) data = [trip]
    if (endpoint === 'trips/trip/invitations') {
      const body = request.postDataJSON()
      expect(body.maxUses).toBe(10)
      expect(Date.parse(body.expiresAt)).toBeGreaterThan(Date.now())
      data = { ...body, id: 'invite', tripId: trip.id, url }
    }
    if (endpoint === 'trips/trip/invitations/invite' && request.method() === 'DELETE') {
      revoked = true
      return route.fulfill({ status: 204, headers })
    }
    if (endpoint === 'invitations/' + token) {
      if (revoked) return route.fulfill({ status: 404, headers, json: {} })
      data = { trip }
    }
    if (endpoint === 'invitations/' + token + '/accept') {
      if (!authenticated) return route.fulfill({ status: 401, headers, json: {} })
      expect(request.method()).toBe('POST')
      joined = true
      data = trip
    }
    await route.fulfill({ headers, json: { data, meta: { nextCursor: null } } })
  })
}

test('organizer creates, copies, reopens and revokes an invitation', async ({ page }) => {
  await mockInvitations(page, true)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (text: string) => (window.name = text) },
    })
  })
  await page.goto('/dashboard/trips/trip/participants')
  const invite = page.getByRole('button', { name: 'Пригласить участников' })
  await invite.click()
  await page.getByRole('button', { name: 'Создать ссылку' }).click()
  await expect(page.getByLabel('Ссылка-приглашение')).toHaveValue(url)
  await page.getByRole('button', { name: 'Скопировать ссылку' }).click()
  expect(await page.evaluate(() => window.name)).toBe(url)
  await page.getByText('QR-код', { exact: true }).click()
  await expect(page.getByAltText('QR-код приглашения в поездку')).toHaveAttribute(
    'src',
    /^data:image\/png/,
  )
  await page.reload()
  await invite.click()
  await page.getByRole('button', { name: 'Отозвать ссылку' }).click()
  await expect(page.getByRole('button', { name: 'Создать ссылку' })).toBeVisible()
  await page.goto(path)
  await expect(page.getByText('Приглашение недоступно')).toBeVisible()
})

async function openGuestInvitation(page: Page) {
  await mockInvitations(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(path)
  await page.getByRole('button', { name: 'Присоединиться к поездке' }).click()
  await expect(page).toHaveURL(/\/login\?redirect=/)
}

async function submitAndJoin(page: Page, submit: string) {
  await page.getByPlaceholder('you@example.com').fill('anna@example.test')
  await page.getByPlaceholder('Не менее 8 символов').fill('TestPass123')
  await page.getByRole('button', { name: submit, exact: true }).click()
  await expect(page).toHaveURL(path)
  await page.getByRole('button', { name: 'Присоединиться к поездке' }).click()
  await expect(page.getByText('Только просмотр', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Редактировать поездку' })).toHaveCount(0)
}

test('guest joins after login', async ({ page }) => {
  await openGuestInvitation(page)
  await submitAndJoin(page, 'Войти')
  await expect(page).toHaveURL('/dashboard/trips/trip/plan')
})

test('guest joins after registration', async ({ page }) => {
  await openGuestInvitation(page)
  await page.getByRole('link', { name: 'Зарегистрироваться' }).click()
  await page.getByPlaceholder('Как к вам обращаться?').first().fill('Анна')
  await page.getByText('Согласен с условиями использования').click()
  await submitAndJoin(page, 'Создать аккаунт')
  await expect(page).toHaveURL('/dashboard/trips/trip/plan')
})
