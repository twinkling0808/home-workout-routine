// The three original instrumental loops are bundled locally; ids are their MP3 basenames.
// They are synthesized by tools/make-tracks.py, so the files can be regenerated or tuned there.
export const TRACKS = [
  { id: 'first-bounce', title: '퍼스트 바운스', genre: '팝 펑크', bpm: 140,
    mood: '밝고 통통 튀는 시작 곡' },
  { id: 'core-flow', title: '코어 플로우', genre: '디스코 하우스', bpm: 128,
    mood: '신나게 이어 가는 펑키 그루브' },
  { id: 'final-lift', title: '파이널 리프트', genre: '일렉트로 댄스', bpm: 138,
    mood: '끝까지 밀어 올리는 에너지' },
  { id: 'golden-storm', title: '골든 스톰', genre: '댄스', bpm: 129,
    mood: '힘차게 밀어붙이는 곡 · Mixkit' },
  { id: 'positive-energy', title: '포지티브 에너지', genre: '댄스', bpm: 136,
    mood: '밝고 경쾌한 에너지 · Mixkit' },
] as const
export type Track = typeof TRACKS[number]
export type BuiltinTrackId = Track['id']
// Songs a user adds from their own files. They exist only on this device (see localTracks.ts).
export type LocalTrackId = `local-${string}`
export type TrackId = BuiltinTrackId | LocalTrackId
export type TrackInfo = {
  id: TrackId; title: string; genre: string; bpm: number | null; mood: string; local: boolean
}
export const DEFAULT_TRACK_ID: BuiltinTrackId = TRACKS[0].id
export const isTrackId = (value: unknown): value is BuiltinTrackId => TRACKS.some(track => track.id === value)
export const isLocalTrackId = (value: unknown): value is LocalTrackId =>
  typeof value === 'string' && /^local-[A-Za-z0-9-]{1,64}$/.test(value)
export const isMusicId = (value: unknown): value is TrackId => isTrackId(value) || isLocalTrackId(value)

const localTracks = new Map<LocalTrackId, TrackInfo>()
export const setLocalTrackInfo = (id: LocalTrackId, title: string) =>
  localTracks.set(id, { id, title, genre: '내 음악', bpm: null, mood: '이 기기에 저장된 곡', local: true })
export const forgetLocalTrackInfo = (id: LocalTrackId) => localTracks.delete(id)

export const trackById = (id: TrackId): TrackInfo => {
  const built = TRACKS.find(track => track.id === id)
  if (built) return { ...built, local: false }
  return localTracks.get(id as LocalTrackId) ?? { ...TRACKS[0], local: false }
}
