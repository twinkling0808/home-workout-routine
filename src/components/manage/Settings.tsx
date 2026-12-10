import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Icon } from '../Icon'
import { Dialog } from '../Dialog'
import { Thumbnail } from '../ExerciseStage'
import { store } from '../../lib/store'
import { durationText, lengthOf, type Routine } from '../../lib/types'
import { stopSpeech } from '../../lib/sound'
import { automaticCue, coverKind } from '../../lib/movements'
import { ExerciseEditor, newExercise } from './ExerciseEditor'
import { Backup } from './Backup'
import { Lock } from './Lock'
import { MusicSettings } from './MusicSettings'
import { CoachVoiceToggle } from '../CoachVoiceToggle'
import type { TrackSelection } from '../TrackPicker'
import './manage.css'
const blank=():Routine=>({id:-1,name:'',category:'전신',exercises:[newExercise()]})
const copy=(r:Routine):Routine=>({...r,exercises:r.exercises.map(e=>({...e}))})
type Tab='routine'|'music'|'general'
const TABS:[Tab,string][]=[['routine','루틴'],['music','배경음악'],['general','일반']]
const TAB_KEY='settings-tab-v1'
const savedTab=():Tab=>{
  try{const v=localStorage.getItem(TAB_KEY);return v==='music'||v==='general'?v:'routine'}catch{return 'routine'}
}
export function Settings({routines,onChange,onBack,initialId,trackSelection}:{
  routines:Routine[];onChange:()=>Promise<void>;onBack:()=>void;initialId?:number;trackSelection:TrackSelection
}) {
  // Opening a routine to edit always lands on the routine tab; otherwise the last tab is remembered.
  const [tab,setTab]=useState<Tab>(()=>initialId===undefined?savedTab():'routine')
  const [nextTab,setNextTab]=useState<Tab|null>(null)
  const [draft,setDraft]=useState<Routine>(()=>{
    const r=routines.find(v=>v.id===initialId)??routines[0]
    return initialId===-1||!r?blank():copy(r)
  })
  const [dirty,setDirty]=useState(false)
  const [busy,setBusy]=useState(false)
  const [feedback,setFeedback]=useState('')
  const [failed,setFailed]=useState(false)
  const [check,setCheck]=useState<'delete'|'discard'|null>(null)
  const [target,setTarget]=useState<Routine|null>(null)
  const fresh=draft.id<0
  useEffect(()=>()=>stopSpeech(),[])
  const edit=(next:Routine)=>{setDraft(next);setDirty(true);setFeedback('')}
  const pick=(next:Routine)=>{setDraft(copy(next));setDirty(false);setFeedback('');setCheck(null);setNextTab(null)}
  const openTab=(next:Tab)=>{
    if(next===tab)return
    if(dirty){setNextTab(next);setTarget(null);setCheck('discard');return}
    setTab(next)
    try{localStorage.setItem(TAB_KEY,next)}catch{/* storage blocked: tab is not remembered */}
  }
  const leaveTab=()=>{
    if(!nextTab)return
    pick(routines.find(r=>r.id===draft.id)??routines[0]??blank())
    setTab(nextTab)
    try{localStorage.setItem(TAB_KEY,nextTab)}catch{/* ignore */}
    setNextTab(null)
  }
  const choose=(next:Routine)=>{
    if(dirty){setTarget(next);setCheck('discard')}else pick(next)
  }
  const remove=async()=>{
    setCheck(null);setBusy(true)
    try {
      await store.deleteRoutine(draft.id)
      await onChange()
      pick(routines.find(r=>r.id!==draft.id)??blank())
      setFailed(false);setFeedback('루틴을 삭제했어요. 이전 운동 기록은 유지돼요.')
    } catch {setFailed(true);setFeedback('삭제하지 못했어요. 연결 상태를 확인해 주세요.')}
    finally {setBusy(false)}
  }
  const restore=async()=>{
    if(busy)return
    setBusy(true)
    try {
      const n=await store.restoreDefaults()
      await onChange()
      setFailed(false);setFeedback(n?`기본 루틴 ${n}개를 되돌렸어요.`:'되돌릴 기본 루틴이 없어요.')
    } catch {setFailed(true);setFeedback('기본 루틴을 불러오지 못했어요. 연결 상태를 확인해 주세요.')}
    finally {setBusy(false)}
  }
  const save=async(e:FormEvent)=>{
    e.preventDefault()
    if(busy)return
    setFailed(true)
    if(!draft.name.trim()){setFeedback('루틴 이름을 입력해 주세요.');return}
    for(const [i,ex] of draft.exercises.entries()){
      if(!ex.name.trim()){setFeedback(`${i+1}번째 동작 이름을 입력해 주세요.`);return}
    }
    setBusy(true);setFeedback('')
    const data={...draft,name:draft.name.trim(),exercises:draft.exercises.map(e=>({...e,name:e.name.trim(),
      cue:e.cue.trim()||automaticCue({...e,name:e.name.trim()})}))}
    try {
      const result=await store.saveRoutine(data)
      await onChange()
      pick(result);setFailed(false);setFeedback('루틴이 저장되었어요. 스튜디오에서 시작할 수 있어요.')
    } catch {setFeedback('저장하지 못했어요. 입력한 내용은 유지되니 다시 시도해 주세요.')}
    finally {setBusy(false)}
  }
  const swap=(index:number,dir:number)=>{
    const next=draft.exercises.slice()
    ;[next[index],next[index+dir]]=[next[index+dir],next[index]]
    edit({...draft,exercises:next})
  }
  return <><div className="page-intro"><div><div className="studio-eyebrow"><i/>나의 설정</div>
    <h1>설정</h1></div>
    <button className="guide-button" onClick={onBack}><Icon name="back" size={15}/>스튜디오로</button></div>
    <div className="settings-tabs" role="tablist" aria-label="설정 구분">{TABS.map(([id,label])=>
      <button key={id} type="button" role="tab" aria-selected={id===tab} className={id===tab?'active':''}
        onClick={()=>openTab(id)}>{label}</button>)}</div>
    {tab==='music'&&<MusicSettings selection={trackSelection}/>}
    {tab==='general'&&<><section className="general-voice glass"><CoachVoiceToggle/></section><Lock/><Backup/>
      <p className="app-version">데일리 무브셋 v{__APP_VERSION__} · {__BUILD_DATE__}{__BUILD_COMMIT__&&` · ${__BUILD_COMMIT__}`}</p></>}
    {tab==='routine'&&<div className="studio-layout"><aside className="routine-library glass"><div className="library-heading">
      <span className="label-icon"><Icon name="layers" size={18}/></span><h2>내 루틴</h2>
      <span className="count-badge">{routines.length}</span></div><div className="routine-library-list">
      {routines.map(r=><button key={r.id} disabled={busy} onClick={()=>choose(r)} aria-pressed={r.id===draft.id}
        className={`routine-card ${r.id===draft.id?'active':''}`}><Thumbnail category={r.category} kind={coverKind(r)}/>
        <span className="routine-card-info"><strong>{r.name}</strong><span className="routine-meta">
          동작 {r.exercises.length}개 · {durationText(lengthOf(r))}</span></span></button>)}</div>
      <button className="add-routine" disabled={busy} onClick={()=>choose(blank())}><Icon name="plus" size={15}/>새 루틴 만들기</button>
      <button className="text-button restore-defaults" disabled={busy} onClick={()=>void restore()}>기본 루틴 되돌리기</button>
    </aside><form className="editor-panel glass" onSubmit={save} onInvalid={e=>{
      const field=e.target as HTMLInputElement
      const label=field.closest('label')?.textContent?.trim()??'입력값'
      setFailed(true);setFeedback(`${label}: ${field.validity.valueMissing?'필수 항목을 입력해 주세요.':'올바른 범위의 값을 입력해 주세요.'}`)
    }}><fieldset disabled={busy} className="editor-content">
      <div className="editor-heading"><div><span className="eyebrow">루틴 구성</span>
        <h2>{fresh?'새 루틴 만들기':'루틴 편집'}</h2></div>{!fresh&&<button type="button" className="delete-button"
          onClick={()=>setCheck('delete')}><Icon name="trash" size={14}/>루틴 삭제</button>}</div>
      <div className="form-row name-row"><label>루틴 이름<input required maxLength={120} value={draft.name}
        placeholder="예: 아침 전신 루틴" onChange={e=>edit({...draft,name:e.target.value})}/></label>
        <label>분류<select value={draft.category} onChange={e=>edit({...draft,category:e.target.value})}>
          {['전신','상체','하체','코어','기타'].map(v=><option key={v}>{v}</option>)}</select></label></div>
      <div className="edit-section-title"><h3>운동 동작 <span>{draft.exercises.length}</span></h3>
        <small>위에서 아래 순서로 진행돼요.</small></div>
      {draft.exercises.map((ex,i)=><ExerciseEditor key={i} exercise={ex} index={i} count={draft.exercises.length}
        onChange={x=>edit({...draft,exercises:draft.exercises.map((v,j)=>j===i?x:v)})}
        onMove={dir=>swap(i,dir)} onRemove={()=>edit({...draft,exercises:draft.exercises.filter((_,j)=>j!==i)})}/>)}
      <button className="add-exercise" type="button" onClick={()=>edit({...draft,exercises:[...draft.exercises,newExercise()]})}>
        <Icon name="plus" size={16}/>동작 추가</button>
      <p className="editor-note"><Icon name="help" size={14}/>마지막 동작 뒤의 휴식 시간은 제외돼요.</p>
      {feedback&&<p role="status" className={`form-feedback ${failed?'error':''}`}>{feedback}</p>}
      <div className="editor-bottom"><span><Icon name="timer" size={15}/>총 {durationText(lengthOf(draft)||0)}</span>
        <button className="primary-button" type="submit"><Icon name="check" size={15}/>{busy?'저장 중…':'루틴 저장'}</button></div>
    </fieldset></form></div>}
    {check&&<Dialog title={check==='delete'?'루틴을 삭제할까요?':'편집한 내용을 닫을까요?'} onClose={()=>setCheck(null)}>
      <p className="confirm-text">{check==='delete'?`‘${draft.name}’ 루틴을 목록에서 삭제해요. 완료한 운동 기록은 그대로 남아요.`:
        '저장하지 않은 변경 사항은 사라져요.'}</p><div className="dialog-actions">
        <button className="secondary-button" onClick={()=>setCheck(null)}>취소</button>
        <button className="primary-button" onClick={()=>check==='delete'?void remove():nextTab?leaveTab():target&&pick(target)}>
          {check==='delete'?'삭제하기':'변경 사항 닫기'}</button></div></Dialog>}
  </>
}
