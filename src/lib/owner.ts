const KEY = 'owner-key-v1'

export const ownerKey = () => {
  try { return localStorage.getItem(KEY) ?? '' } catch { return '' }
}
export const isOwner = () => ownerKey() !== ''

// Opening the private link once (?owner=...) registers this device as the owner's.
export async function registerOwnerFromUrl() {
  const url = new URL(location.href)
  const given = url.searchParams.get('owner')
  if (given === null) return
  url.searchParams.delete('owner')
  history.replaceState(null, '', url.pathname + url.search + url.hash)
  try {
    const res = await fetch(import.meta.env.BASE_URL + 'api/owner', { headers: { 'x-owner-key': given } })
    if (res.ok) localStorage.setItem(KEY, given)
  } catch { /* offline or storage blocked: stay a regular visitor */ }
}
