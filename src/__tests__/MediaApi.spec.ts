import { afterEach, expect, it, vi } from 'vitest'
import apiModule from '@/api/apiModule'
import { photoUrl, uploadPhoto } from '@/api/media'
import { createPinia, setActivePinia } from 'pinia'
import { useTravelStore } from '@/stores/travel'

afterEach(() => vi.restoreAllMocks())

it('uploads multipart files and resolves photos against the API origin', async () => {
  const post = vi
    .spyOn(apiModule, 'post')
    .mockResolvedValue({ data: { photo: '/photos/test.webp' } })
  const file = new File(['image'], 'test.png', { type: 'image/png' })
  Object.defineProperty(file, 'size', { value: 50 * 1024 * 1024 })
  expect(await uploadPhoto(file)).toBe('http://localhost:8000/photos/test.webp')
  const body = post.mock.calls[0]?.[1] as FormData
  expect(body.get('file')).toBe(file)
  expect(photoUrl('https://example.test/photo.png')).toBe('https://example.test/photo.png')
  expect(photoUrl(null)).toBe('')
})

it('rejects invalid formats and oversized files before uploading', async () => {
  const post = vi.spyOn(apiModule, 'post')
  await expect(uploadPhoto(new File(['x'], 'test.svg', { type: 'image/svg+xml' }))).rejects.toThrow(
    'формате',
  )
  await expect(
    uploadPhoto(
      new File([new Uint8Array(50 * 1024 * 1024 + 1)], 'test.png', { type: 'image/png' }),
    ),
  ).rejects.toThrow('50 МБ')
  expect(post).not.toHaveBeenCalled()
})

it('removes only the selected trip membership after successful deletion', async () => {
  setActivePinia(createPinia())
  const store = useTravelStore()
  store.trips = [{ id: 'trip', role: 'organizer' }] as typeof store.trips
  store.participants = [
    { id: 'viewer', tripId: 'trip' },
    { id: 'viewer', tripId: 'other' },
  ] as typeof store.participants
  const remove = vi
    .spyOn(apiModule, 'delete')
    .mockRejectedValueOnce(new Error('Ошибка'))
    .mockResolvedValue(undefined)
  await expect(store.removeMember('trip', 'viewer')).rejects.toThrow('Ошибка')
  expect(store.participants).toHaveLength(2)
  await store.removeMember('trip', 'viewer')
  expect(remove).toHaveBeenLastCalledWith('trips/trip/members/viewer', { notify: false })
  expect(store.participants.map((member) => member.tripId)).toEqual(['other'])
  await expect(store.removeMember('other', 'viewer')).rejects.toThrow('организатор')
})
