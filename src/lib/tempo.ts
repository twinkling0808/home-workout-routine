import { isHold } from './movements'
import type { Exercise } from './types'

export const SPEEDS = [0.75, 1, 1.25] as const
export type Speed = typeof SPEEDS[number]

// Older routine and history snapshots have no rate fields. Never mutate those snapshots.
function validRate(value?: number): Speed {
  return SPEEDS.find(speed => value === speed) ?? 1
}

export const motionRate = (e: Exercise): Speed => isHold(e) ? 1 : validRate(e.motion_speed)
export const cueRate = (e: Exercise): Speed => validRate(e.cue_speed)

// Timing uses real, unrounded seconds; only the text on screen is rounded.
export const exerciseSeconds = (e: Exercise) => e.duration / motionRate(e)
export const rateSummary = (e: Exercise) => isHold(e) ? `자세 유지 · 구령 ${cueRate(e)}배`
  : motionRate(e) === cueRate(e) ? `속도 ${motionRate(e)}배` : `운동 ${motionRate(e)}배 · 구령 ${cueRate(e)}배`
