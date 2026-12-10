import { ownerKey } from './owner'

export const api = (path: string, init: RequestInit = {}) => {
  const key = ownerKey()
  const headers = new Headers(init.headers)
  if (key) headers.set('x-owner-key', key)
  return fetch(import.meta.env.BASE_URL + 'api/' + path.replace(/^\/+/, ''), { ...init, headers })
}
