// The three original instrumental loops are bundled locally; ids are their MP3 basenames.
// They are synthesized by tools/make-tracks.py, so the files can be regenerated or tuned there.
export const TRACKS = [
  { id: 'first-bounce', title: '퍼스트 바운스', genre: '팝 펑크', bpm: 140,
    mood: '밝고 통통 튀는 시작 곡' },
  { id: 'core-flow', title: '코어 플로우', genre: '디스코 하우스', bpm: 128,
    mood: '신나게 이어 가는 펑키 그루브' },
  { id: 'final-lift', title: '파이널 리프트', genre: '일렉트로 댄스', bpm: 138,
    mood: '끝까지 밀어 올리는 에너지' },
] as const
export type Track = typeof TRACKS[number]
export type TrackId = Track['id']
export const DEFAULT_TRACK_ID: TrackId = TRACKS[0].id
export const isTrackId = (value: unknown): value is TrackId => TRACKS.some(track => track.id === value)
export const trackById = (id: TrackId): Track => TRACKS.find(track => track.id === id) ?? TRACKS[0]
