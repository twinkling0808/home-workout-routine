import type { Exercise } from '../lib/types'
import { clock, displaySeconds } from '../lib/types'
import { isHold } from '../lib/movements'
import { HOLD_LEAD } from '../lib/tempo'
import { Icon } from './Icon'

type Props = {
  exercise: Exercise; index: number; steps: number; rest: boolean
  remaining: number; phaseDuration: number; count: number; visualOnly: boolean
}
// A single timer for both layouts. The arc is decorative and reads the same phase clock as the digits.
const point = (angle: number, r: number) => {
  const rad = angle * Math.PI / 180
  return [140 + r * Math.sin(rad), 134 - r * Math.cos(rad)]
}
const arc = `M${point(-110, 124)} A124,124 0 1 1 ${point(110, 124)}`
const graduations = Array.from({length: 45}, (_, i) => {
  const angle = -110 + i * 5
  return `M${point(angle, 113)} L${point(angle, i % 4 === 0 ? 106 : 110)}`
}).join(' ')
export function SessionTimer({exercise, index, steps, rest, remaining, phaseDuration, count, visualOnly}: Props) {
  const held = isHold(exercise)
  // A held pose starts with a short spoken lead-in; the clock stays on the full hold time until it ends.
  const lead = held && !rest ? HOLD_LEAD : 0
  const preparing = lead > 0 && remaining > phaseDuration - lead
  const shown = lead ? Math.min(remaining, phaseDuration - lead) : remaining
  const [minutes, seconds] = clock(shown).split(':')
  const left = Math.min(1, Math.max(0, shown / Math.max(.001, phaseDuration - lead)))
  const label = rest ? '남은 휴식 시간' : preparing ? '자세 준비' : '남은 시간'
  return <div className="timer-block" data-rest={rest || undefined}>
    <div className="movement-label"><span>{rest ? '다음 동작' : '현재 동작'}</span>
      <b>{String(index + 1).padStart(2, '0')} <i>/ {String(steps).padStart(2, '0')}</i></b></div>
    <h3>{exercise.name}</h3>
    <div className="timer-face">
      <svg className="phase-dial" aria-hidden="true" focusable="false" viewBox="0 0 280 188" fill="none">
        <path className="dial-ticks" d={graduations}/>
        <path className="dial-track" d={arc}/>
        <path className="dial-remaining" d={arc} pathLength="100" strokeDasharray="100 101"
          strokeDashoffset={100 * (1 - left)}/>
      </svg>
      <div className="time-label"><Icon name="timer" size={15}/>{label}</div>
      <div className={`timer-digits${minutes.length > 2 ? ' extended' : ''}`} role="timer"
        aria-label={`${label} ${displaySeconds(shown)}초`}>{minutes}<span>:</span>{seconds}</div>
    </div>
    {!rest && !held ? <div className="coach-readout" aria-label={`횟수 가이드 ${count}, 목표 ${exercise.reps}회`}>
      <div><span className="coach-label"><Icon name="repeat" size={15}/>횟수 가이드</span>
        <strong className="coach-reps">{count}<small> / {exercise.reps}회</small></strong></div>
      <div className="coach-ticks" aria-hidden="true">{Array.from({length: Math.min(exercise.reps, 15)}, (_, i) =>
        <i key={i} className={(i+1) / Math.min(exercise.reps,15) <= count / exercise.reps ? 'lit' : ''}/>)}</div>
      {visualOnly && <p className="coach-note">구령 간격이 짧아 횟수를 화면으로 안내해요.</p>}
    </div> : <div className="target-reps"><span><Icon name={held ? 'timer' : 'repeat'} size={15}/>
      {held ? '목표 유지' : '목표 반복'}</span><strong>{held ? exercise.duration : exercise.reps}
        <small>{held ? '초' : '회'}</small></strong></div>}
  </div>
}
