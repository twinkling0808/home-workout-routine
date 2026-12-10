import { useState } from 'react'
import { Icon } from '../Icon'
import { speak, unlockAudio, stopSpeech } from '../../lib/sound'
import { ExerciseStage } from '../ExerciseStage'
import { Dialog } from '../Dialog'
import { movements, instructions, mediaPath, isAutomaticCue, automaticCue, isHold } from '../../lib/movements'
import type { Exercise } from '../../lib/types'
import { motionRate, cueRate } from '../../lib/tempo'
import { durationForPace, paceOf } from '../../lib/counting'
import { ExerciseTempo } from './ExerciseTempo'
export const newExercise=():Exercise=>({name:'',duration:30,reps:20,rest:10,animation:'stepjack',cue:'',
  motion_speed:1,cue_speed:1})
function PaceField({exercise:e,onChange}:{exercise:Exercise;onChange:(e:Exercise)=>void}) {
  const [draft,setDraft]=useState<string|null>(null)
  const shown=draft??String(Math.round(paceOf(e.duration,e.reps)*10)/10)
  return <label>한 회당 시간
    <span className="unit-input"><input type="number" min=".5" max="60" step=".5" required value={shown}
      onChange={v=>{setDraft(v.target.value);const pace=v.target.valueAsNumber
        if(Number.isFinite(pace)&&pace>=.5)onChange({...e,duration:durationForPace(e.reps,pace)})}}
      onBlur={()=>setDraft(null)}/><span>초</span></span></label>
}
export function ExerciseEditor({exercise:e,index,count,onChange,onMove,onRemove}: {
  exercise:Exercise;index:number;count:number;onChange:(e:Exercise)=>void;onMove:(direction:number)=>void;onRemove:()=>void
}) {
  const [preview, setPreview] = useState(false)
  const field=(key:keyof Exercise,value:string|number)=>{
    const next={...e,[key]:value}
    // Keep the pace per repetition when the target count changes; the total time follows.
    if(key==='reps'&&!isHold(e)&&e.reps>1&&Number.isFinite(value as number)&&(value as number)>1)
      next.duration=durationForPace(value as number,paceOf(e.duration,e.reps))
    if(key==='animation'){
      if(!e.name || e.name===movements[e.animation])next.name=movements[next.animation]
      if(isHold(next)){next.reps=1;next.motion_speed=1}
    }
    if(['animation','duration','reps','name'].includes(key)&&isAutomaticCue(e))next.cue=''
    onChange(next)
  }
  const id=`exercise-${index}`
  return <fieldset className="exercise-editor">
    <legend className="visually-hidden">{index+1}번째 동작</legend>
    <div className="edit-row-title"><span className="number-tag">{String(index+1).padStart(2,'0')}</span>
      <h3>{e.name||'새 동작'}</h3><div className="row-tools">
        <button type="button" className="icon-button" title="위로 이동" aria-label={`${index+1}번째 동작 위로 이동`}
          disabled={index===0} onClick={()=>onMove(-1)}><Icon name="up" size={16}/></button>
        <button type="button" className="icon-button" title="아래로 이동" aria-label={`${index+1}번째 동작 아래로 이동`}
          disabled={index===count-1} onClick={()=>onMove(1)}><Icon name="down" size={16}/></button>
        <button type="button" className="icon-button" title="동작 빼기" aria-label={`${index+1}번째 동작 빼기`}
          disabled={count===1} onClick={onRemove}><Icon name="close" size={15}/></button></div></div>
    <div className="form-row two"><label>동작 이름<input required maxLength={120} pattern={String.raw`.*\S.*`} title="공백이 아닌 동작 이름을 입력해 주세요." value={e.name}
      placeholder="예: 스텝잭" onChange={v=>field('name',v.target.value)}/></label>
      <label>예시 애니메이션<select value={e.animation} onChange={v=>field('animation',v.target.value)}>
        {Object.entries(movements).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label></div>
    <button type="button" className="edit-video-preview" onClick={()=>setPreview(true)}>
      <img src={mediaPath(e.animation,'jpg')} alt=""/><span><small>동작 영상</small>
        <strong>{movements[e.animation]} 미리보기</strong></span><i><Icon name="play" size={13}/></i></button>
    {preview&&<Dialog title={`${movements[e.animation]} · 영상 미리보기`} onClose={()=>setPreview(false)} wide>
      <ExerciseStage kind={e.animation} name={e.name||movements[e.animation]} index={index} playback="preview" rate={motionRate(e)}/>
      <p className="motion-instruction">{instructions[e.animation]}</p></Dialog>}
    {(isHold(e)||e.animation==='goodmorning')&&<p className="edit-target-tip">{isHold(e)?
      '권장 유지 시간은 20~30초예요. 운동 시간으로 조절하세요.':'권장 목표는 12~15회예요. 목표 반복에서 조절하세요.'}</p>}
    <div className={`form-row ${isHold(e)?'two':'three'}`}>{([
      ['reps','목표 반복','회',1,9999],['duration',isHold(e)?'유지 시간':'기본 운동 시간','초',1,3600],['rest','운동 후 휴식','초',0,3600],
    ] as const).filter(([key])=>key!=='reps'||!isHold(e))
      .map(([key,title,unit,min,max])=>key==='duration'&&!isHold(e)&&e.reps>1?
      <PaceField key={key} exercise={e} onChange={onChange}/>:<label key={key}>{title}
      <span className="unit-input"><input type="number" min={min} max={max} step="1" required
        value={Number.isNaN(e[key])?'':e[key]} onChange={v=>field(key,v.target.valueAsNumber)}/>
        <span>{unit}</span></span></label>)}</div>
    <ExerciseTempo exercise={e} onChange={onChange}/>
    <label className="cue-field" htmlFor={`${id}-cue`}>음성 구령 문구</label>
    <div className="cue-input-group"><input id={`${id}-cue`} maxLength={400} value={e.cue}
      placeholder={automaticCue({...e,name:e.name||movements[e.animation]})} onChange={v=>field('cue',v.target.value)}/>
      <button type="button" className="listen-button" title="구령 미리 듣기" aria-label={`${index+1}번째 구령 미리 듣기`}
        onClick={()=>{unlockAudio();stopSpeech();speak(e.cue.trim()||automaticCue({...e,name:e.name||movements[e.animation]}),
          .95,{kind:e.animation,rate:cueRate(e)})}}>
        <Icon name="volume" size={17}/></button></div>
  </fieldset>
}
