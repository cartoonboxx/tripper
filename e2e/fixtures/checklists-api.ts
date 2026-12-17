import type { Page } from '@playwright/test'

interface Item {
  id: string
  title: string
  checked: boolean
  position: number
}
interface List {
  id: string
  tripId: string | null
  title: string
  items: Item[]
}

export async function mockChecklistsApi(page: Page, lists: List[] = []) {
  const state = { lists, role: 'organizer', fail: '', writes: [] as string[], counter: 0 }
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace('/api/v1/', '')
    const method = request.method()
    const headers = {
      'Access-Control-Allow-Origin': request.headers().origin || 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    }
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (path === 'auth/csrf') return route.fulfill({ json: { data: { token: 'csrf' } }, headers })
    if (path === 'users/me')
      return route.fulfill({
        json: {
          data: { id: 'user', name: 'Анна', email: 'anna@example.test', avatarColor: '#eee' },
        },
        headers,
      })
    if (method !== 'GET') {
      const operation = `${method} ${path}`
      state.writes.push(operation)
      if (state.fail === operation) {
        state.fail = ''
        return route.fulfill({
          status: 500,
          json: { message: 'Не удалось сохранить изменения' },
          headers,
        })
      }
      const body = method === 'DELETE' ? {} : request.postDataJSON()
      if (method === 'POST' && path === 'checklists') {
        const list: List = {
          id: `list-${++state.counter}`,
          tripId: body.tripId ?? null,
          title: body.title.trim(),
          items: [],
        }
        state.lists.push(list)
        return route.fulfill({ status: 201, json: { data: list }, headers })
      }
      const parts = path.split('/')
      const list = state.lists.find((list) => list.id === parts[1])
      if (!list)
        return route.fulfill({ status: 404, json: { message: 'Чек-лист не найден' }, headers })
      if (parts[2] === 'copy') {
        const copy: List = {
          ...list,
          id: `list-${++state.counter}`,
          tripId: body.tripId,
          items: list.items.map((item) => ({
            ...item,
            id: `item-${++state.counter}`,
            checked: false,
          })),
        }
        state.lists.push(copy)
        return route.fulfill({ status: 201, json: { data: copy }, headers })
      }
      if (parts[2] === 'item-order') {
        list.items = (body.itemIds as string[]).map((id, position) => ({
          ...list.items.find((item) => item.id === id)!,
          position,
        }))
        return route.fulfill({ json: { data: list }, headers })
      }
      if (parts[2] === 'items') {
        if (method === 'POST') {
          const item = {
            id: `item-${++state.counter}`,
            title: body.title,
            checked: false,
            position: list.items.length,
          }
          list.items.push(item)
          return route.fulfill({ status: 201, json: { data: item }, headers })
        }
        const item = list.items.find((item) => item.id === parts[3])!
        if (method === 'PATCH') {
          Object.assign(item, body)
          return route.fulfill({ json: { data: item }, headers })
        }
        list.items = list.items.filter((item) => item.id !== parts[3])
        list.items.forEach((item, position) => {
          item.position = position
        })
        return route.fulfill({ status: 204, headers })
      }
      if (method === 'PATCH') {
        list.title = body.title
        return route.fulfill({ json: { data: list }, headers })
      }
      state.lists = state.lists.filter((item) => item.id !== list.id)
      return route.fulfill({ status: 204, headers })
    }
    if (path === 'checklists') {
      return route.fulfill({
        json: {
          data: state.lists.filter((list) => list.tripId === url.searchParams.get('tripId')),
          meta: { nextCursor: null },
        },
        headers,
      })
    }
    const data: Record<string, unknown[]> = {
      trips: [
        {
          id: 'trip',
          name: 'Рим',
          country: 'Италия',
          startDate: '2099-01-01',
          endDate: '2099-01-03',
          role: state.role,
        },
      ],
    }
    return route.fulfill({ json: { data: data[path] ?? [], meta: { nextCursor: null } }, headers })
  })
  return state
}
