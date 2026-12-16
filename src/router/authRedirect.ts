export function authRedirect(value: unknown) {
  if (typeof value !== 'string') return '/dashboard'
  if (/^\/join\/[a-f0-9]{64}$/.test(value)) return value
  if (/^\/dashboard(?:[/?#]|$)/.test(value)) return value
  return '/dashboard'
}
