// Spoken standalone Korean numbers, not the shortened forms used before counters.
const ones = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
const tens = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']
const sino = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
export function koreanCount(n: number): string {
  if (n < 100) return tens[Math.floor(n / 10)] + ones[n % 10]
  // The editor permits up to 9,999. Above 99 use unambiguous Sino-Korean counting.
  return String(n).split('').reverse().map((v, pos) => {
    const digit = Number(v)
    return digit ? (digit === 1 && pos ? '' : sino[digit]) + (['', '십', '백', '천'][pos] ?? '') : ''
  }).reverse().join('')
}
export const COUNT_CLIPS = 10
// Voice counts 1-10 and starts over, so every spoken word is short and fits its time slot.
export const spokenNumber = (n: number) => ((n - 1) % 10) + 1
export function makeCountPlan(duration: number, reps: number, baseDuration = duration) {
  // Reserve a fixed part of the motion timeline for the introduction and final count.
  // These positions scale only with the movement, never with the cue or its load time.
  const stretch = duration / baseDuration
  const first = Math.min(5.5, baseDuration * .26) * stretch
  const last = duration - Math.min(1.35, baseDuration * .18) * stretch
  const spacing = reps > 1 ? (last - first) / (reps - 1) : 0
  return { first, spacing }
}
export type CountPlan = ReturnType<typeof makeCountPlan>
export function scheduledCount(t: number, plan: CountPlan, target: number) {
  if (t < plan.first) return 0
  if (target === 1) return 1
  return Math.min(target, 1 + Math.floor((t - plan.first) / plan.spacing))
}

// Seconds between two repetitions as the schedule actually spaces them.
export function paceOf(duration: number, reps: number) {
  return reps > 1 ? makeCountPlan(duration, reps).spacing : 0
}
// Base duration (at 1x) that makes repetitions come `pace` seconds apart. Inverse of makeCountPlan.
export function durationForPace(reps: number, pace: number) {
  const span = (reps - 1) * pace
  let d = 5.5 + 1.35 + span
  if (d < 21.15) {
    d = (span + 1.35) / .74
    if (d < 7.5 || d >= 21.15) d = span / .56
  }
  return Math.min(3600, Math.max(1, Math.round(d)))
}
