import phrases from '../../tools/audio/phrases.json'
import { isLocalTrackId, isTrackId } from './tracks'
import { localAudioUrl } from './localTracks'
export type CueOptions = { rest?: boolean; kind?: string; rate?: number }
const nativeCounts: Readonly<Record<string, string>> = {
  '12': '열두', '15': '열다섯', '16': '열여섯', '20': '스무', '24': '스물네', '30': '삼십',
}
function normalize(text: string) {
  return text.normalize('NFKC')
    .replace(/W\s*[-–—~·]?\s*Y/gi, '더블유 와이')
    .replace(/(\d+)\s*회/g, (_, count: string) => `${nativeCounts[count] ?? count} 회`)
    .replace(/20\s*초/g, '이십 초')
    .replace(/[\s,.!?。！？]/g, '')
}
const clips = new Map(Object.entries(phrases).map(([id, text]) => [normalize(text), id]))
const restPrefix = normalize('잠시 휴식하세요')
export const audioUrl = (clip: string) => isLocalTrackId(clip) ? localAudioUrl(clip)
  : `${import.meta.env.BASE_URL}media/${isTrackId(clip) ? 'sound' : 'coach'}/${clip}.mp3`
export function resolveCue(text: string, options: CueOptions) {
  const key = normalize(text)
  const isRest = options.rest || key.startsWith(restPrefix)
  const exact = clips.get(key)
  if (exact) return { clip: exact, customized: false }
  if (isRest) return { clip: 'rest', customized: false }
  // An animation choice alone doesn't specify the configured count or hold time.
  // Never announce a seed's target just because the user chose the same video.
  return { clip: 'start', customized: Boolean(key) }
}
