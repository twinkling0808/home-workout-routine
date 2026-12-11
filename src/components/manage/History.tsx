import { useState, useEffect, useCallback } from 'react'
import type { WorkoutRecord } from '../../lib/types'
import { durationText } from '../../lib/types'
import { workSeconds, rateSummary } from '../../lib/tempo'
import { store } from '../../lib/store'
import { Icon } from '../Icon'
import { Thumbnail } from '../ExerciseStage'
import { targetText, coverKind } from '../../lib/movements'
function dayKey(d:Date) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
const DAYS=['월','화','수','목','금','토','일']
// Consecutive days with a finished workout. A day not yet done today doesn't break a streak running through yesterday.
function rhythm(records:WorkoutRecord[]) {
  const done=new Set(records.map(r=>dayKey(new Date(r.completed_at))))
  const now=new Date()
  const back=(n:number)=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-n);return d}
  let streak=0
  for(let i=done.has(dayKey(back(0)))?0:1;done.has(dayKey(back(i)));i++)streak++
  const sinceMonday=(now.getDay()+6)%7
  const week=DAYS.map((label,i)=>{const d=back(sinceMonday-i);return {label,done:done.has(dayKey(d)),today:i===sinceMonday,future:i>sinceMonday}})
  return {streak,week}
}
export function History({onBack}:{onBack:()=>void}) {
  const today=dayKey(new Date())
  const [date,setDate]=useState(today)
  const [records,setRecords]=useState<WorkoutRecord[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState(false)
  const [open,setOpen]=useState<number|null>(null)
  const [asking,setAsking]=useState<number|null>(null)
  const [failed,setFailed]=useState(false)
  const load=useCallback(async()=>{
    setLoading(true);setError(false)
    try {
      const result=await store.sessions()
      if(!Array.isArray(result))throw new Error()
      setRecords(result)
    } catch {setError(true)} finally {setLoading(false)}
  },[])
  useEffect(()=>{void load()},[load])
  const remove=async(id:number)=>{
    setFailed(false)
    try {
      await store.deleteSession(id)
      setRecords(list=>list.filter(r=>r.id!==id));setAsking(null);setOpen(null)
    } catch {setFailed(true)}
  }
  const filtered=records.filter(r=>!date||dayKey(new Date(r.completed_at))===date)
  const total=filtered.reduce((n,r)=>n+r.elapsed,0)
  const count=filtered.reduce((n,r)=>n+r.routine.exercises.length,0)
  const {streak,week}=rhythm(records)
  const label=date===today?'오늘':date?`${Number(date.slice(5,7))}월 ${Number(date.slice(-2))}일`:'전체'
  return <><div className="page-intro"><div><div className="studio-eyebrow"><i/>나의 운동 일지</div>
    <h1>운동 기록</h1><p>완료한 루틴과 동작을 살펴보고, 나의 운동 리듬을 확인하세요.</p></div>
    <button className="guide-button" onClick={onBack}><Icon name="back" size={15}/>스튜디오로</button></div>
    <section className="history-panel glass"><div className="history-filter"><div><span className="eyebrow">완료 기록</span>
      <h2>{label}의 운동</h2></div><div className="date-controls">
      <label><span className="visually-hidden">조회 날짜</span><input type="date" value={date}
        onChange={e=>{setDate(e.target.value);setOpen(null)}}/></label>
      <button className={date===today?'chosen':''} onClick={()=>setDate(today)}>오늘</button>
      <button className={!date?'chosen':''} onClick={()=>setDate('')}>전체</button></div></div>
      {loading?<div className="load-state" role="status"><span className="loading-ring"/>기록을 불러오고 있어요.</div>:
      error?<div className="load-state" role="alert"><h3>기록을 불러오지 못했어요.</h3>
        <button className="secondary-button" onClick={load}>다시 불러오기</button></div>:<>
      <div className="rhythm"><div className="rhythm-streak"><Icon name="flag" size={15}/><strong>{streak}</strong><small>일 연속</small></div>
        <ol className="rhythm-week" aria-label="이번 주 운동한 날">{week.map(d=><li key={d.label}
          className={`${d.done?'done':''} ${d.today?'today':''} ${d.future?'future':''}`}
          aria-label={`${d.label}요일 ${d.done?'운동함':'운동 안 함'}`}><span>{d.done?<Icon name="check" size={13}/>:null}</span>
          <small>{d.label}</small></li>)}</ol></div>
      <div className="journal-stats">{[
        ['flag','완료한 루틴',`${filtered.length}`,'개'],['activity','완료한 동작',`${count}`,'개'],
        ['timer','총 소요 시간',durationText(total),''],
      ].map(([icon,title,number,unit])=><div key={title}><span><Icon name={icon} size={15}/>{title}</span>
        <strong>{number}<small>{unit}</small></strong></div>)}</div>
      <div className="history-list-title"><h3>완료한 루틴</h3><span className="count-badge">{filtered.length}</span></div>
      {filtered.length===0?<div className="journal-empty"><span className="empty-symbol"><Icon name="history" size={29}/></span>
        <h3>아직 완료한 운동이 없어요</h3><p>{date!==today&&date?'다른 날짜를 선택하거나 전체 기록을 확인해 보세요.':
          '루틴을 끝까지 마치면 이곳에 운동 기록이 쌓여요.'}</p>
        <button className="secondary-button" onClick={date!==today&&date?()=>setDate(''):onBack}>
          {date!==today&&date?'전체 기록 보기':'운동 스튜디오로'}<Icon name="arrow" size={14}/></button></div>:
        <div className="record-list">{filtered.map(r=><article key={r.id} className="record-card">
          <button className="record-toggle" aria-expanded={open===r.id} onClick={()=>setOpen(open===r.id?null:r.id)}>
            <Thumbnail category={r.routine.category} kind={coverKind(r.routine)}/><span><small>{new Date(r.completed_at).toLocaleString('ko-KR',{
              month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'})} 완료</small>
              <strong>{r.routine.name}</strong><small>동작 {r.routine.exercises.length}개 · {durationText(r.elapsed)}</small></span>
            <i><Icon name={open===r.id?'up':'down'} size={18}/></i></button>
          {open===r.id&&<div className="record-details">
            <div className="record-delete">{asking===r.id?<><span>이 기록을 삭제할까요?</span>
              <button className="danger-button" onClick={()=>void remove(r.id)}>삭제</button>
              <button className="secondary-button" onClick={()=>{setAsking(null);setFailed(false)}}>취소</button></>:
              <button className="secondary-button" onClick={()=>{setAsking(r.id);setFailed(false)}}>
                <Icon name="trash" size={14}/>기록 삭제</button>}
              {failed&&asking===r.id&&<small role="alert">삭제하지 못했어요. 다시 시도해 주세요.</small>}</div><p>완료 당시의 설정 · 실제 수행 횟수가 아닌 설정 횟수예요.</p>
            <ol className="detail-list">{r.routine.exercises.map((e,i)=><li key={i}><span>{String(i+1).padStart(2,'0')}</span>
              <strong>{e.name}</strong><small>설정 {targetText(e)} · 운동 {durationText(workSeconds(e))}
              {i<r.routine.exercises.length-1&&e.rest>0?` · 휴식 ${e.rest}초`:''}
              <br/>{rateSummary(e)}</small></li>)}</ol></div>}
        </article>)}</div>}
      </>}
    </section></>
}
