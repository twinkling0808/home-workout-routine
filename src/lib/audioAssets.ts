import { isLocalTrackId, isTrackId } from './tracks'
import { localAudioUrl } from './localTracks'
import { getCoachVoice } from './coachVoice'
import { movements } from './movements'
export type CueOptions = { rest?: boolean; kind?: string; rate?: number; clip?: string }
// Recorded cue pieces (tools/voice/render.py): a movement name followed by a count or a hold time.
const REP_WORDS: Record<number, string> = {
  3: '세', 4: '네', 5: '다섯', 6: '여섯', 7: '일곱', 8: '여덟', 9: '아홉', 10: '열', 11: '열한', 12: '열두',
  13: '열세', 14: '열네', 15: '열다섯', 16: '열여섯', 17: '열일곱', 18: '열여덟', 19: '열아홉', 20: '스무',
  21: '스물한', 22: '스물두', 23: '스물세', 24: '스물네', 25: '스물다섯', 26: '스물여섯', 27: '스물일곱',
  28: '스물여덟', 29: '스물아홉', 30: '삼십', 40: '사십', 50: '오십',
}
const HOLD_WORDS: Record<number, string> = {
  10: '십', 15: '십오', 20: '이십', 25: '이십오', 30: '삼십', 40: '사십', 45: '사십오', 50: '오십', 60: '육십',
}
const wordNumber = (words: Record<number, string>, token: string) => {
  if (/^\d+$/.test(token)) return Number(token) in words ? Number(token) : 0
  return Number(Object.keys(words).find(n => words[Number(n)] === token) ?? 0)
}
export const audioUrl = (clip: string) => isLocalTrackId(clip) ? localAudioUrl(clip)
  : isTrackId(clip) ? `${import.meta.env.BASE_URL}media/sound/${clip}.mp3`
  : `${import.meta.env.BASE_URL}media/coach/${getCoachVoice()}/${clip}.mp3`
const REST = /^잠시 휴식하세요\.?\s*다음 동작은\s*(.+?)입니다\.?$/
const REPS = /^(.+?),?\s*(?:좌우\s*)?(\S+)\s*회\s*시작합니다\.?$/
const HOLD = /^(.+?),?\s*(\S+)\s*초\s*동안\s*자세를\s*유지하세요\.?$/
export function resolveCue(text: string, options: CueOptions) {
  if (options.clip) return { clips: [options.clip], customized: false }
  const raw = text.trim()
  const name = options.kind ? movements[options.kind] : undefined
  if (options.rest || raw.startsWith('잠시 휴식하세요')) {
    const next = REST.exec(raw)?.[1]?.trim()
    const spoken = name && next === name ? `rest-${options.kind}` : 'rest'
    return { clips: [spoken], customized: false }
  }
  if (!raw) return { clips: ['start'], customized: false }
  // An animation choice alone doesn't specify the configured count or hold time, so only a cue that
  // names the movement and a recorded count or time is played from the recordings.
  const reps = REPS.exec(raw)
  if (reps && name && reps[1].trim() === name) {
    const n = wordNumber(REP_WORDS, reps[2])
    if (n) return { clips: [`name-${options.kind}`, `rep-${n}`], customized: false }
  }
  const hold = HOLD.exec(raw)
  if (hold && name && hold[1].trim() === name) {
    const n = wordNumber(HOLD_WORDS, hold[2])
    if (n) return { clips: [`name-${options.kind}`, `hold-${n}`], customized: false }
  }
  return { clips: ['start'], customized: true }
}
