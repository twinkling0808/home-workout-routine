const KEY = 'owner-key-v1'
const url = (path: string) => import.meta.env.BASE_URL + 'api/' + path

// Until a password is set, every device is the owner's (open). Once locked, only devices holding the password are.
let access = { locked: true, owner: false }

export const storedKey = () => {
  try { return localStorage.getItem(KEY) ?? '' } catch { return '' }
}
export const isOwner = () => access.owner
export const isLocked = () => access.locked

const ask = (path: string, key: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers)
  if (key) headers.set('x-owner-key', encodeURIComponent(key))
  return fetch(url(path), { ...init, headers })
}

// Runs before the first screen: registers this device from the private link, then learns the lock state.
export async function initAccess() {
  const page = new URL(location.href)
  const given = page.searchParams.get('owner')
  if (given !== null) {
    page.searchParams.delete('owner')
    history.replaceState(null, '', page.pathname + page.search + page.hash)
    try {
      const res = await ask('lock', given)
      const state = await res.json() as { locked: boolean; owner: boolean }
      if (res.ok && state.locked && state.owner) localStorage.setItem(KEY, given)
    } catch { /* offline or storage blocked: stay a regular visitor */ }
  }
  try {
    const res = await ask('lock', storedKey())
    if (!res.ok) throw new Error()
    access = await res.json()
    // A saved password the server no longer accepts (changed or removed) is dropped.
    if (access.locked && !access.owner && storedKey()) localStorage.removeItem(KEY)
  } catch {
    access = { locked: true, owner: storedKey() !== '' } // offline: trust what this device already holds
  }
}

export async function setPassword(password: string) {
  const res = await ask('lock', storedKey(), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
  })
  if (!res.ok) throw new Error(String(res.status))
  localStorage.setItem(KEY, password)
}

export async function removePassword() {
  const res = await ask('lock', storedKey(), { method: 'DELETE' })
  if (!res.ok) throw new Error(String(res.status))
  localStorage.removeItem(KEY)
}

// Link that registers another device as the owner's.
export const registerLink = () =>
  `${location.origin}${location.pathname}?owner=${encodeURIComponent(storedKey())}`
