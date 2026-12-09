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
export const COUNT_CLIPS = 99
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
