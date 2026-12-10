import { useCallback, useState } from 'react'
import type { Routine } from './types'

export const MAX_SETS = 20
const MIN_BREAK = 30 // seconds between sets, at least
const KEY = 'routine-sets-v1'

const read = (): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number> } catch { return {} }
}

// Repeat the routine `sets` times as one continuous run. The last move of each set rests before the next one.
export function expandSets(routine: Routine, sets: number): Routine {
  if (sets <= 1) return routine
  const exercises = Array.from({ length: sets }, (_, s) => routine.exercises.map((e, i) => ({
    ...e, rest: s < sets - 1 && i === routine.exercises.length - 1 ? Math.max(e.rest, MIN_BREAK) : e.rest,
  }))).flat()
  return { ...routine, name: `${routine.name} · ${sets}세트`, exercises }
}

// Number of sets per routine, remembered on this device.
export function useSets() {
  const [map, setMap] = useState(read)
  const setsOf = (id: number) => Math.min(MAX_SETS, Math.max(1, Math.floor(map[id] ?? 1)))
  const setSets = useCallback((id: number, n: number) => {
    const value = Math.min(MAX_SETS, Math.max(1, Math.floor(n) || 1))
    setMap(prev => {
      const next = { ...prev, [id]: value }
      try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
      return next
    })
  }, [])
  return { setsOf, setSets }
}
