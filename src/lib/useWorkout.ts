import { useState, useEffect, useCallback, useRef } from 'react'
import { api } from './api'
import { localTimestamp } from './date'
import { exerciseSeconds } from './tempo'
import { lengthOf } from './types'
import type { Routine, WorkoutRecord } from './types'
export type Mode = 'idle' | 'running' | 'paused' | 'completed'
type Pending = Omit<WorkoutRecord,'id'>
export function useWorkout() {
  const [routine,setRoutine] = useState<Routine|null>(null)
  const [mode,setMode] = useState<Mode>('idle')
  const [elapsed,setElapsed] = useState(0)
  const [saveState,setSaveState] = useState<'idle'|'saving'|'saved'|'error'>('idle')
  const [pending,setPending] = useState<Pending|null>(null)
  const started = useRef(0)
  const carried = useRef(0)
  const id = useRef('')
  const completed = useRef(false)
  const start = useCallback((r:Routine)=>{
    id.current=globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    completed.current=false
    started.current=performance.now()
    carried.current=0
    setRoutine(r)
    setElapsed(0)
    setPending(null)
    setSaveState('idle')
    setMode('running')
  },[])
  const pause=useCallback(()=>{
    if(mode!=='running')return
    carried.current+=performance.now()-started.current
    setElapsed(Math.min(carried.current / 1000, routine ? lengthOf(routine) : 0))
    setMode('paused')
  },[mode,routine])
  const resume=useCallback(()=>{
    started.current=performance.now()
    setMode('running')
  },[])
  const reset=useCallback(()=>{
    setMode('idle')
    setElapsed(0)
    setRoutine(null)
    setPending(null)
    setSaveState('idle')
    carried.current=0
  },[])
  const save=useCallback(async(record:Pending)=>{
    setSaveState('saving')
    try {
      const response=await api('sessions',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(record)})
      if(!response.ok)throw new Error()
      if(id.current===record.run_id)setSaveState('saved')
    } catch { if(id.current===record.run_id)setSaveState('error') }
  },[])
  useEffect(()=>{
    if(mode!=='running'||!routine)return
    const total=lengthOf(routine)
    const update=()=>{
      const secs=(carried.current+performance.now()-started.current)/1000
      setElapsed(Math.min(secs,total))
      if(secs>=total&&!completed.current){
        completed.current=true
        setMode('completed')
        const record={run_id:id.current,routine,elapsed:total,completed_at:localTimestamp(new Date())}
        setPending(record)
        void save(record)
      }
    }
    update()
    const timer=window.setInterval(update,100)
    return ()=>window.clearInterval(timer)
  },[mode,routine,save])
  useEffect(()=>{
    if(mode!=='running'&&mode!=='paused'&&saveState!=='error'&&saveState!=='saving')return
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[mode,saveState])
  const readElapsed = useCallback(() => (carried.current +
    (mode === 'running' ? performance.now() - started.current : 0)) / 1000, [mode])
  return {routine,mode,elapsed,readElapsed,runId:id.current,start,pause,resume,reset,saveState,pending,
    retry:()=>pending&&save(pending)}
}
export function currentStep(routine:Routine,elapsed:number) {
  let phaseStart=0
  for(let i=0;i<routine.exercises.length;i++){
    const e=routine.exercises[i]
    const end=phaseStart+exerciseSeconds(e)
    if(elapsed<end)return {index:i,rest:false,remaining:end-elapsed,phaseStart}
    const restEnd=end+(i<routine.exercises.length-1 ? e.rest : 0)
    if(elapsed<restEnd)return {index:i,rest:true,remaining:restEnd-elapsed,phaseStart:end}
    phaseStart=restEnd
  }
  return {index:routine.exercises.length-1,rest:false,remaining:0,phaseStart}
}
