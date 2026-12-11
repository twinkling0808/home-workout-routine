import { useEffect, useRef, useState } from 'react'
import { isHold } from './movements'
import type { Exercise } from './types'
import type { Mode } from './useWorkout'
import { makeCountPlan, scheduledCount, spokenNumber } from './counting'
import { exerciseSeconds } from './tempo'
import { speak, speakCount, stopSpeech, warmCounts } from './sound'
import { HOLD_LEAD } from './tempo'
type Options = {
  runId: string; stepIndex: number; rest: boolean; mode: Mode; voice: boolean; voiceRate: number
  exercise: Exercise; cue: string; phaseStart: number; readElapsed: () => number
}
type Tempo = { key: string; seen: number; introHandled: boolean }
export function useWorkoutCoach({ runId, stepIndex, rest, mode, voice, exercise, cue, phaseStart, readElapsed,
  voiceRate }: Options) {
  const key = `${runId}:${stepIndex}:${rest}`
  const state = useRef<Tempo>({ key: '', seen: 0, introHandled: false })
  const [frame, setFrame] = useState({ key: '', count: 0, visualOnly: false })
  useEffect(() => {
    if (state.current.key !== key || mode === 'idle') {
      state.current = { key, seen: 0, introHandled: false }
      setFrame({ key, count: 0, visualOnly: false })
    }
    if (mode !== 'running' && mode !== 'paused') return stopSpeech
    const phase = state.current
    const seconds = () => Math.max(0, readElapsed() - phaseStart)
    const duration = exerciseSeconds(exercise)
    const target = exercise.reps
    const held = isHold(exercise)
    const plan = makeCountPlan(duration, target, exercise.duration)
    if (!phase.introHandled) {
      // A paused or muted entry still consumes the introduction; don't replay it later.
      phase.introHandled = true
      if (mode === 'running' && voice && (rest || held || seconds() < plan.first)) {
        speak(cue, .95, { rest, kind: exercise.animation, rate: voiceRate })
      }
    }
    if (rest) return stopSpeech
    if (held) {
      // A held pose has nothing to count, so call out every 10 seconds held and the last three seconds.
      const hold = exercise.duration
      const marks = [] as { at: number; run: () => void }[]
      if (hold >= 15) for (let m = 10; m <= 60 && hold - m >= 5; m += 10) {
        marks.push({ at: HOLD_LEAD + m, run: () => speak('', .95, { clip: `mark-${m}`, rate: voiceRate }) })
      }
      if (hold >= 10) for (const k of [3, 2, 1]) {
        const at = HOLD_LEAD + hold - k
        marks.push({ at, run: () => speakCount(k, { rate: voiceRate, window: {
          startWithin: () => at + .25 - seconds(), remaining: () => at + 1 - seconds() } }) })
      }
      let said = marks.filter(m => m.at <= seconds()).length // Resuming never replays past marks.
      if (mode === 'paused' || !voice) return stopSpeech
      const holdTimer = window.setInterval(() => {
        const t = seconds()
        while (said < marks.length && marks[said].at <= t) {
          const mark = marks[said++]
          if (t - mark.at < .4 && document.visibilityState !== 'hidden') mark.run()
        }
      }, 50)
      return () => { window.clearInterval(holdTimer); stopSpeech() }
    }
    if (voice && mode === 'running') warmCounts(phase.seen + 1, target)
    function tick(allowAudio: boolean) {
      const t = seconds()
      const n = scheduledCount(t, plan, target)
      if (n <= phase.seen) return
      phase.seen = n
      setFrame({ key, count: n, visualOnly: false })
      if (!allowAudio || !voice || t >= duration || document.visibilityState === 'hidden') return
      const start = plan.first + (n - 1) * plan.spacing
      const next = n === target ? duration : start + plan.spacing
      const startBy = start + Math.min(.18, (next - start) / 2)
      warmCounts(n + 1, target)
      const showVisualFallback = () => setFrame(frame =>
        frame.key === key && frame.count === n && !frame.visualOnly ? { ...frame, visualOnly: true } : frame)
      if (t >= startBy) { showVisualFallback(); return } // Never read an outdated count.
      speakCount(spokenNumber(n), {
        rate: voiceRate,
        window: {
          startWithin: () => document.visibilityState === 'hidden' ? 0 : startBy - seconds(),
          remaining: () => next - seconds(),
        },
        onSkip: showVisualFallback,
      })
    }
    tick(mode === 'running')
    if (mode === 'paused') return stopSpeech
    const timer = window.setInterval(() => tick(true), 50)
    return () => { window.clearInterval(timer); stopSpeech() }
  }, [key, mode, voice, voiceRate, rest, cue, exercise, phaseStart, readElapsed])
  return frame.key === key ? frame : { count: 0, visualOnly: false }
}
