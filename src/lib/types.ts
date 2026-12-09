import { exerciseSeconds, type Speed } from './tempo'

export type Exercise = {
  name: string
  reps: number
  duration: number
  rest: number
  cue: string
  animation: string
  motion_speed?: Speed
  cue_speed?: Speed
}
export type Routine = {
  id: number
  name: string
  category: string
  exercises: Exercise[]
}
export type WorkoutRecord = {
  id: number
  run_id: string
  routine: Routine
  elapsed: number
  completed_at: string
}
export type Page = 'studio' | 'history' | 'settings'
export const lengthOf = (r: Routine) => r.exercises.reduce((n, e, i) =>
  n + exerciseSeconds(e) + (i < r.exercises.length - 1 ? e.rest : 0), 0)
export const displaySeconds = (seconds: number) => Math.max(0, Math.ceil(seconds - 1e-8))
export const durationText = (seconds: number) => {
  const n = displaySeconds(seconds)
  const minutes = Math.floor(n / 60)
  return `${minutes ? `${minutes}분` : ''}${minutes && n % 60 ? ' ' : ''}${n % 60 || !minutes ? `${n % 60}초` : ''}`
}
export const clock = (seconds: number) => {
  const n = displaySeconds(seconds)
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
}
