import { useState } from 'react'
import type { Routine } from '../lib/types'
import { durationText, lengthOf } from '../lib/types'
import { exerciseSeconds, motionRate, rateSummary } from '../lib/tempo'
import { instructions, isHold, mediaPath, targetText } from '../lib/movements'
import { ExerciseStage } from './ExerciseStage'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
export function Sequence({routine, index, onDetails}: {routine: Routine; index: number; onDetails: () => void}) {
  const [peek, setPeek] = useState<number | null>(null)
  const example = peek === null ? null : routine.exercises[peek]
  return <section className="sequence-panel glass"><div className="sequence-heading">
    <h2><Icon name="list" size={20}/>루틴 시퀀스</h2>
    <button className="text-button" onClick={onDetails}>상세 보기<Icon name="arrow" size={13}/></button></div>
    <div className="sequence-scroll"><ol className="sequence-list film-list">{routine.exercises.map((e,i) =>
      <li key={i} className={i === index ? 'current' : i < index ? 'done' : ''} aria-current={i === index ? 'step' : undefined}>
        <button type="button" onClick={() => setPeek(i)} aria-label={`${i+1}번째 ${e.name} 영상 미리보기`}>
          <div className={`sequence-shot tone-${i % 6}`}>
            <span className="shot-num">{i < index ? <Icon name="check" size={11}/> : String(i+1).padStart(2,'0')}</span>
            <img src={mediaPath(e.animation, 'thumb')} alt=""/>
            <span className="shot-play"><Icon name="play" size={9}/></span>
          </div>
          <div className="shot-description"><strong title={e.name}>{e.name}</strong>
            <small>{isHold(e) ? targetText(e) : `${durationText(exerciseSeconds(e))} · ${targetText(e)}`}</small></div>
        </button>
      </li>)}</ol></div>
    <div className="sequence-summary"><span><Icon name="layers" size={13}/>총 {routine.exercises.length}개 동작</span>
      <i/><span><Icon name="clock" size={13}/>예상 소요 시간 <b>{durationText(lengthOf(routine))}</b></span>
      <small>휴식 포함</small></div>
    {example && <Dialog wide title={`${example.name} · 영상 미리보기`} onClose={() => setPeek(null)}>
      <ExerciseStage kind={example.animation} index={peek!} name={example.name} playback="preview" rate={motionRate(example)}/>
      <p className="motion-instruction"><Icon name="activity" size={15}/>{instructions[example.animation]}</p>
      <p className="motion-peek-meta">목표 {targetText(example)} · {durationText(exerciseSeconds(example))} · {rateSummary(example)}</p>
    </Dialog>}
  </section>
}
