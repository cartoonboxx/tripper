import type { Page } from '@playwright/test'

export async function mockDashboardApi(page: Page, data: Record<string, unknown> = {}) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1/', '')
    const headers = {
      'Access-Control-Allow-Origin': request.headers().origin || 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (path === 'users/me')
      return route.fulfill({
        json: {
          data: { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#e9dfcf' },
        },
        headers,
      })
    await route.fulfill({ json: { data: data[path] ?? [], meta: { nextCursor: null } }, headers })
  })
}
