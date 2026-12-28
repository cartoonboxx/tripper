import apiModule, { type ApiResponse } from './apiModule'

export const maxPhotoSizeMb = 50

export function photoUrl(photo?: string | null): string {
  if (!photo) return ''
  if (!photo.startsWith('/photos/')) return photo
  const base = new URL(
    import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1',
    window.location.origin,
  )
  return new URL(photo, base).href
}

export async function uploadPhoto(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Выберите фото в формате JPG, PNG или WebP.')
  }
  if (file.size > maxPhotoSizeMb * 1024 * 1024)
    throw new Error(`Фото должно быть не больше ${maxPhotoSizeMb} МБ.`)
  const body = new FormData()
  body.append('file', file)
  const response = await apiModule.post<ApiResponse<{ photo: string }>>('media', body, {
    notify: false,
    timeout: 180000,
  })
  if (!response.data?.photo) throw new Error('Сервер не вернул адрес фотографии.')
  return photoUrl(response.data.photo)
}
