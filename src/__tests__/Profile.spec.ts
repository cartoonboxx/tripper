import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import apiModule from '@/api/apiModule'
import { useTravelStore } from '@/stores/travel'

const profile = { name: 'Мария Котова', email: 'maria@example.test', avatarColor: '#123456' }
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => vi.restoreAllMocks())

it('saves the profile and updates the current user across trips', async () => {
  const patch = vi.spyOn(apiModule, 'patch').mockResolvedValue({ data: { id: 'user', ...profile } })
  const store = useTravelStore()
  store.userId = 'user'
  store.participants = [
    {
      id: 'user',
      tripId: 'trip',
      name: 'Старое имя',
      email: 'old@example.test',
      color: '#ffffff',
      role: 'organizer',
    },
    {
      id: 'other',
      tripId: 'trip',
      name: 'Другой участник',
      email: 'other@example.test',
      color: '#ffffff',
      role: 'viewer',
    },
  ]
  await store.saveProfile(profile)
  expect(patch).toHaveBeenCalledWith('users/me', profile, { notify: false })
  expect(store.profile).toEqual(profile)
  expect(store.participants[0]).toMatchObject({
    name: profile.name,
    email: profile.email,
    color: profile.avatarColor,
  })
  expect(store.participants[1]?.name).toBe('Другой участник')
})

it('preserves the saved profile when the API rejects the change', async () => {
  vi.spyOn(apiModule, 'patch').mockRejectedValue(new Error('Email уже занят'))
  const store = useTravelStore()
  const before = { ...store.profile }
  await expect(store.saveProfile(profile)).rejects.toThrow('Email уже занят')
  expect(store.profile).toEqual(before)
})

it('ignores a saved profile response after logout', async () => {
  let finish!: (value: unknown) => void
  vi.spyOn(apiModule, 'patch').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  const store = useTravelStore()
  store.userId = 'user'
  const pending = store.saveProfile(profile)
  store.clearData()
  finish({ data: { id: 'user', ...profile } })
  await expect(pending).rejects.toThrow('Аккаунт изменился')
  expect(store.profile.name).toBe('')
})
