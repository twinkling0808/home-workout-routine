// Which recorded coach voice this device uses. Stored only on the device.
export type CoachVoice = 'f' | 'm'
const KEY = 'coach-voice-v1'
const read = (): CoachVoice => {
  try { return localStorage.getItem(KEY) === 'm' ? 'm' : 'f' } catch { return 'f' }
}
let current: CoachVoice = read()
const listeners = new Set<() => void>()
export const getCoachVoice = () => current
export const onCoachVoiceChange = (listener: () => void) => { listeners.add(listener) }
export function setCoachVoice(voice: CoachVoice) {
  if (voice === current) return
  current = voice
  try { localStorage.setItem(KEY, voice) } catch { /* Storage blocked: the choice lasts for this visit. */ }
  listeners.forEach(listener => listener())
}
