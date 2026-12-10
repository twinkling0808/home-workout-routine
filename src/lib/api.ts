import { storedKey } from './owner'

export const api = (path: string, init: RequestInit = {}) => {
  const key = storedKey()
  const headers = new Headers(init.headers)
  if (key) headers.set('x-owner-key', encodeURIComponent(key))
  return fetch(import.meta.env.BASE_URL + 'api/' + path.replace(/^\/+/, ''), { ...init, headers })
}
