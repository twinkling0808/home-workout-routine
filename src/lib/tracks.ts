// The three original instrumental loops are bundled locally; ids are their MP3 basenames.
export const TRACKS = [
  { id: 'first-bounce', title: '퍼스트 바운스', genre: '업비트 팝', bpm: 126,
    mood: '스텝잭에 어울리는 가벼운 바운스' },
  { id: 'core-flow', title: '코어 플로우', genre: '퓨처 하우스', bpm: 128,
    mood: '반복 동작을 받쳐 주는 묵직한 베이스' },
  { id: 'final-lift', title: '파이널 리프트', genre: '퓨처 하우스', bpm: 132,
    mood: '마지막 세트에 힘을 싣는 신스 리듬' },
] as const
export type Track = typeof TRACKS[number]
export type TrackId = Track['id']
export const DEFAULT_TRACK_ID: TrackId = TRACKS[0].id
export const isTrackId = (value: unknown): value is TrackId => TRACKS.some(track => track.id === value)
export const trackById = (id: TrackId): Track => TRACKS.find(track => track.id === id) ?? TRACKS[0]
