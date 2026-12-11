import { useCallback, useState, useEffect } from 'react'
import { store } from './lib/store'
import type { Page, Routine } from './lib/types'
import { useWorkout, currentStep } from './lib/useWorkout'
import { unlockAudio, speakFinish } from './lib/sound'
import { useTrackSelection } from './lib/useTrackSelection'
import { expandSets, useSets } from './lib/sets'
import { Header } from './components/Header'
import { AudioNotice } from './components/AudioNotice'
import { Icon } from './components/Icon'
import { RoutineLibrary } from './components/RoutineLibrary'
import { WorkoutPanel } from './components/WorkoutPanel'
import { Sequence } from './components/Sequence'
import { Completion } from './components/Completion'
import { Dialog } from './components/Dialog'
import { Guide, RoutineDetails } from './components/StudioDialogs'
import { Settings } from './components/manage/Settings'
import { History } from './components/manage/History'
import './styles/base.css'
import './styles/studio.css'
import './styles/details.css'
import './styles/responsive.css'
import './styles/motion.css'
import './styles/sound.css'
import './styles/mobile-studio.css'
export default function App() {
  const [page,setPage]=useState<Page>('studio')
  const [routines,setRoutines]=useState<Routine[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState(false)
  const [selectedId,setSelectedId]=useState<number|null>(null)
  const [editId,setEditId]=useState<number|undefined>()
  const [dialog,setDialog]=useState<'guide'|'details'|null>(null)
  const [soundOpen,setSoundOpen]=useState(false)
  const trackSelection=useTrackSelection()
  const [confirm,setConfirm]=useState<{message:string;action:()=>void}|null>(null)
  const workout=useWorkout()
  const {setsOf,setSets}=useSets()
  const selected=routines.find(r=>r.id===(workout.routine?.id??selectedId))??routines[0]
  // While a run is active the panel follows the repeated routine; otherwise it previews the chosen number of sets.
  const sets=selected?(workout.routine?Math.round(workout.routine.exercises.length/selected.exercises.length)||1:setsOf(selected.id)):1
  const shown=selected?(workout.routine??expandSets(selected,sets)):undefined
  const load=useCallback(async()=>{
    setError(false)
    try {
      const result=await store.routines()
      if(!Array.isArray(result))throw new Error()
      setRoutines(result)
    } catch {setError(true)} finally {setLoading(false)}
  },[])
  useEffect(()=>{void load()},[load])
  useEffect(()=>{if(workout.mode==='completed')speakFinish()},[workout.mode])
  useEffect(()=>{
    document.title=`${page==='studio'?'운동 스튜디오':page==='history'?'운동 기록':'설정'} · 데일리 무브셋`
  },[page])
  const navigate=(p:Page)=>{
    if(page===p)return
    if(workout.mode==='running')workout.pause()
    if(workout.mode==='completed'&&workout.saveState==='saved')workout.reset()
    setDialog(null)
    setSoundOpen(false)
    setPage(p)
    window.scrollTo({top:0})
  }
  const settings=(id?:number)=>{setEditId(id);navigate('settings')}
  const guard=(action:()=>void)=>{
    if(workout.mode==='running'||workout.mode==='paused'){
      workout.pause()
      setConfirm({message:'진행 중인 운동은 저장되지 않아요. 현재 운동을 종료할까요?',action})
    }else if(workout.saveState==='error'){
      setConfirm({message:'아직 저장되지 않은 운동 기록이 있어요. 저장하지 않고 이동할까요?',action})
    }else action()
  }
  const start=(r:Routine)=>{unlockAudio();setSelectedId(r.id);workout.start(expandSets(r,setsOf(r.id)))}
  const showSession=()=>{
    if(!window.matchMedia('(max-width: 800px)').matches)return
    requestAnimationFrame(()=>{
      const panel=document.getElementById('workout-session')
      panel?.focus({preventScroll:true})
      panel?.scrollIntoView({block:'start'})
    })
  }
  const ready=()=>guard(()=>{workout.reset();setPage('studio')})
  return <div className="app-shell"><Header page={page} navigate={p=>{if(p==='settings')setEditId(undefined);navigate(p)}}/>
    <main className="page-container">
      {page==='settings'?<Settings routines={routines} onChange={load} initialId={editId} trackSelection={trackSelection} onBack={()=>navigate('studio')}/>:
      page==='history'?<History onBack={()=>navigate('studio')}/>:
      workout.mode==='completed'&&workout.pending?<Completion record={workout.pending} status={workout.saveState}
        onRetry={workout.retry} onHistory={()=>navigate('history')} onReturn={ready}/>:
      <><div className="page-intro"><div><div className="studio-eyebrow"><i/>나의 트레이닝 공간</div>
        <h1>운동 스튜디오</h1><p>나만의 루틴에 맞춰, 오늘의 움직임을 시작하세요.</p></div>
        <button className="guide-button" onClick={()=>setDialog('guide')}><Icon name="book" size={16}/>이용 가이드</button></div>
        {error?<div className="load-state glass" role="alert"><Icon name="history"/><h2>루틴을 불러오지 못했어요</h2>
          <p>연결 상태를 확인한 뒤 다시 시도해 주세요.</p><button className="primary-button" onClick={load}>다시 불러오기</button></div>:
        loading?<div className="load-state glass" role="status"><span className="loading-ring"/>루틴을 준비하고 있어요.</div>:
        !selected?<div className="load-state glass"><Icon name="layers"/><h2>첫 루틴을 만들어 보세요</h2>
          <p>원하는 동작과 시간을 설정해 나만의 운동을 시작하세요.</p>
          <button className="primary-button" onClick={()=>settings(-1)}>새 루틴 만들기</button></div>:
        <div className="studio-layout"><div className="session-column">
          <WorkoutPanel routine={shown!} sets={sets} onSets={n=>setSets(selected.id,n)} mode={workout.mode} elapsed={workout.elapsed}
            trackSelection={trackSelection}
            runId={workout.runId} readElapsed={workout.readElapsed} volumeOpen={soundOpen} setVolumeOpen={setSoundOpen}
            onPlay={()=>{unlockAudio();if(workout.mode==='running')workout.pause();
              else {if(workout.mode==='paused')workout.resume();else start(selected);showSession()}}}
            onReset={ready} onSettings={()=>settings(selected.id)}/>
          <Sequence routine={selected} index={currentStep(shown!,workout.elapsed).index%selected.exercises.length} onDetails={()=>setDialog('details')}/>
        </div><RoutineLibrary routines={routines} selected={selected.id} trackId={trackSelection.trackId}
          onSelect={r=>guard(()=>{start(r);showSession()})} onAdd={()=>settings(-1)} onSound={()=>setSoundOpen(true)}/></div>}
      </>}
    </main>
    <footer className="site-footer"><span><Icon name="activity" size={15}/>데일리 무브셋</span>
      <i/>당신의 일상에, 건강한 리듬을.</footer>
    <AudioNotice/>
    {dialog==='guide'&&<Guide onClose={()=>setDialog(null)}/>}
    {dialog==='details'&&selected&&<RoutineDetails routine={selected} onClose={()=>setDialog(null)} onEdit={()=>settings(selected.id)}/>}
    {confirm&&<Dialog title="현재 운동 종료" onClose={()=>setConfirm(null)}><p className="confirm-text">{confirm.message}</p>
      <div className="dialog-actions"><button className="secondary-button" onClick={()=>setConfirm(null)}>취소</button>
        <button className="primary-button" onClick={()=>{confirm.action();setConfirm(null)}}>종료하기</button></div></Dialog>}
  </div>
}
