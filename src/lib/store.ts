import { api } from './api'
import { isOwner } from './owner'
import { DEFAULT_TRACK_ID, isTrackId, type BuiltinTrackId } from './tracks'
import type { Routine, WorkoutRecord } from './types'

// One door for routines, records and the chosen track. The owner's device talks to the server;
// every other device keeps everything in its own browser, so nothing of theirs reaches the server.
type NewRecord = Omit<WorkoutRecord, 'id'>
export type Backup = { app: 'daily-moveset'; version: 1; routines: Routine[]; sessions: WorkoutRecord[] }

const ROUTINES = 'guest-routines-v1'
const SESSIONS = 'guest-sessions-v1'
const TRACK = 'guest-track-v1'

const load = <T,>(key: string): T | null => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : null } catch { return null }
}
const save = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { throw new Error('storage unavailable') }
}
async function ok<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(String(res.status))
  return res.json() as Promise<T>
}
const nextId = (items: { id: number }[]) => items.reduce((n, v) => Math.max(n, v.id), 0) + 1
const jsonInit = (method: string, body: unknown): RequestInit =>
  ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

async function guestRoutines(): Promise<Routine[]> {
  const saved = load<Routine[]>(ROUTINES)
  if (saved) return saved
  const defaults = await ok<Omit<Routine, 'id'>[]>(await api('defaults'))
  const seeded = defaults.map((r, i) => ({ ...r, id: i + 1 }))
  save(ROUTINES, seeded)
  return seeded
}

export const store = {
  routines: async (): Promise<Routine[]> =>
    isOwner() ? ok<Routine[]>(await api('routines')) : guestRoutines(),

  saveRoutine: async (routine: Routine): Promise<Routine> => {
    const fresh = routine.id < 0
    if (isOwner()) return ok<Routine>(await api(fresh ? 'routines' : `routines/${routine.id}`,
      jsonInit(fresh ? 'POST' : 'PUT', routine)))
    const all = await guestRoutines()
    const saved = fresh ? { ...routine, id: nextId(all) } : routine
    save(ROUTINES, fresh ? [...all, saved] : all.map(r => r.id === saved.id ? saved : r))
    return saved
  },

  deleteRoutine: async (id: number): Promise<void> => {
    if (isOwner()) { const res = await api(`routines/${id}`, { method: 'DELETE' }); if (!res.ok) throw new Error(); return }
    save(ROUTINES, (await guestRoutines()).filter(r => r.id !== id))
  },

  sessions: async (): Promise<WorkoutRecord[]> => {
    if (isOwner()) return ok<WorkoutRecord[]>(await api('sessions'))
    return (load<WorkoutRecord[]>(SESSIONS) ?? []).slice().sort((a, b) => b.completed_at.localeCompare(a.completed_at))
  },

  deleteSession: async (id: number): Promise<void> => {
    if (isOwner()) { const res = await api(`sessions/${id}`, { method: 'DELETE' }); if (!res.ok) throw new Error(); return }
    save(SESSIONS, (load<WorkoutRecord[]>(SESSIONS) ?? []).filter(s => s.id !== id))
  },

  saveSession: async (record: NewRecord): Promise<void> => {
    if (isOwner()) { const res = await api('sessions', jsonInit('POST', record)); if (!res.ok) throw new Error(); return }
    const all = load<WorkoutRecord[]>(SESSIONS) ?? []
    if (all.some(s => s.run_id === record.run_id)) return
    save(SESSIONS, [...all, { ...record, id: nextId(all) }])
  },

  track: async (): Promise<BuiltinTrackId> => {
    if (!isOwner()) { const id = load<unknown>(TRACK); return isTrackId(id) ? id : DEFAULT_TRACK_ID }
    const data = await ok<{ track_id?: unknown } | null>(await api('settings/soundtrack', { cache: 'no-store' }))
    if (!isTrackId(data?.track_id)) throw new Error('Unexpected soundtrack selection')
    return data.track_id
  },

  saveTrack: async (id: BuiltinTrackId): Promise<BuiltinTrackId> => {
    if (!isOwner()) { save(TRACK, id); return id }
    const data = await ok<{ track_id?: unknown } | null>(await api('settings/soundtrack', jsonInit('PUT', { track_id: id })))
    if (!isTrackId(data?.track_id)) throw new Error('Unexpected soundtrack selection')
    return data.track_id
  },

  // Brings back starter routines that are missing by name; routines the user made are never touched.
  restoreDefaults: async (): Promise<number> => {
    const defaults = await ok<Omit<Routine, 'id'>[]>(await api('defaults'))
    const have = new Set((await store.routines()).map(r => r.name))
    const missing = defaults.filter(d => !have.has(d.name))
    for (const routine of missing) await store.saveRoutine({ ...routine, id: -1 })
    return missing.length
  },

  // Backup file for visitors: everything this device holds.
  exportBackup: async (): Promise<Backup> =>
    ({ app: 'daily-moveset', version: 1, routines: await guestRoutines(), sessions: await store.sessions() }),

  importBackup: (data: unknown): { routines: number; sessions: number } => {
    const b = data as Partial<Backup> | null
    if (!b || b.app !== 'daily-moveset' || !Array.isArray(b.routines) || !Array.isArray(b.sessions)) throw new Error('format')
    const valid = (r: Routine) => r && typeof r.id === 'number' && typeof r.name === 'string' && Array.isArray(r.exercises)
    const routines = b.routines.filter(valid)
    const sessions = b.sessions.filter(s => s && typeof s.run_id === 'string' && valid(s.routine))
    if (!routines.length) throw new Error('format')
    save(ROUTINES, routines)
    save(SESSIONS, sessions)
    return { routines: routines.length, sessions: sessions.length }
  },
}
