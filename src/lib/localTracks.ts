// Songs added by a user stay on this device only (IndexedDB). They are never sent to the server.
import { forgetLocalTrackInfo, isLocalTrackId, setLocalTrackInfo, type LocalTrackId, type TrackId, type TrackInfo } from './tracks'

const DB_NAME = 'daily-moveset-music'
const MAX_BYTES = 25 * 1024 * 1024
const MAX_TRACKS = 10
const CHOICE_KEY = 'local-track-choice-v1'
const PROBE_MS = 8000
export const ACCEPT_AUDIO = 'audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac'

export class LocalTrackError extends Error {
  constructor(readonly reason: 'size' | 'type' | 'full' | 'decode' | 'storage') { super(reason) }
}
type Meta = { id: LocalTrackId; title: string; size: number; added: number }

let dbPromise: Promise<IDBDatabase> | undefined
const urls = new Map<LocalTrackId, string>()

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('meta', { keyPath: 'id' })
      request.result.createObjectStore('blobs')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(Error('blocked'))
  }).catch(error => { dbPromise = undefined; throw error })
  return dbPromise
}
const request = <T>(req: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
const finished = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
  tx.oncomplete = () => resolve()
  tx.onerror = () => reject(tx.error)
  tx.onabort = () => reject(tx.error ?? Error('aborted'))
})

const isAudioFile = (file: File) => file.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|oga|flac)$/i.test(file.name)

// Checks that the browser can actually play the file before it is saved.
function probe(blob: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const audio = new Audio()
    // Reading duration first: load() below resets the element and clears it.
    const done = (outcome: number | null) => {
      window.clearTimeout(timer)
      audio.removeAttribute('src'); audio.load(); URL.revokeObjectURL(url)
      if (outcome !== null && Number.isFinite(outcome) && outcome > 0) resolve(outcome)
      else reject(new LocalTrackError('decode'))
    }
    const timer = window.setTimeout(() => done(null), PROBE_MS)
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => done(audio.duration)
    audio.onerror = () => done(null)
    audio.src = url
  })
}

export async function listLocalTracks(): Promise<TrackInfo[]> {
  try {
    const conn = await openDb()
    const metas = await request(conn.transaction('meta', 'readonly').objectStore('meta').getAll() as IDBRequest<Meta[]>)
    metas.sort((a, b) => a.added - b.added)
    return metas.map(meta => {
      setLocalTrackInfo(meta.id, meta.title)
      return { id: meta.id, title: meta.title, genre: '내 음악', bpm: null, mood: '이 기기에 저장된 곡', local: true }
    })
  } catch {
    return [] // Storage can be blocked (private browsing); the built-in songs still work.
  }
}

export async function addLocalTrack(file: File): Promise<TrackInfo> {
  if (file.size === 0 || file.size > MAX_BYTES) throw new LocalTrackError('size')
  if (!isAudioFile(file)) throw new LocalTrackError('type')
  if ((await listLocalTracks()).length >= MAX_TRACKS) throw new LocalTrackError('full')
  await probe(file)
  const id = `local-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)}` as LocalTrackId
  const title = file.name.replace(/\.[^.]+$/, '').trim().slice(0, 40) || '내 음악'
  const meta: Meta = { id, title, size: file.size, added: Date.now() }
  try {
    const conn = await openDb()
    const tx = conn.transaction(['meta', 'blobs'], 'readwrite')
    tx.objectStore('meta').put(meta)
    tx.objectStore('blobs').put(file, id)
    await finished(tx)
  } catch {
    throw new LocalTrackError('storage')
  }
  setLocalTrackInfo(id, title)
  return { id, title, genre: '내 음악', bpm: null, mood: '이 기기에 저장된 곡', local: true }
}

export async function removeLocalTrack(id: LocalTrackId): Promise<void> {
  const conn = await openDb()
  const tx = conn.transaction(['meta', 'blobs'], 'readwrite')
  tx.objectStore('meta').delete(id)
  tx.objectStore('blobs').delete(id)
  await finished(tx)
  const url = urls.get(id)
  if (url) URL.revokeObjectURL(url)
  urls.delete(id)
  forgetLocalTrackInfo(id)
}

// Gives the audio layer a playable URL for a local song. Built-in songs need no preparation.
export async function ensureTrackReady(id: TrackId): Promise<boolean> {
  if (!isLocalTrackId(id)) return true
  if (urls.has(id)) return true
  try {
    const conn = await openDb()
    const blob = await request(conn.transaction('blobs', 'readonly').objectStore('blobs').get(id) as IDBRequest<Blob | undefined>)
    if (!blob) return false
    urls.set(id, URL.createObjectURL(blob))
    return true
  } catch {
    return false
  }
}

export const localAudioUrl = (id: string) => urls.get(id as LocalTrackId) ?? ''

export function readLocalChoice(): LocalTrackId | null {
  try {
    const value = localStorage.getItem(CHOICE_KEY)
    return isLocalTrackId(value) ? value : null
  } catch { return null }
}
export function writeLocalChoice(id: LocalTrackId | null) {
  try {
    if (id) localStorage.setItem(CHOICE_KEY, id)
    else localStorage.removeItem(CHOICE_KEY)
  } catch { /* Storage blocked: the choice lasts for this visit only. */ }
}

export const localTrackMessage = (error: unknown) => {
  const reason = error instanceof LocalTrackError ? error.reason : 'storage'
  return {
    size: '25MB 이하의 파일만 넣을 수 있어요.',
    type: '오디오 파일(mp3, m4a, wav 등)만 넣을 수 있어요.',
    full: '내 음악은 10곡까지 넣을 수 있어요. 한 곡을 지우고 다시 넣어 주세요.',
    decode: '이 파일은 재생할 수 없어요. 다른 파일을 골라 주세요.',
    storage: '곡을 저장하지 못했어요. 기기의 저장 공간을 확인해 주세요.',
  }[reason]
}
