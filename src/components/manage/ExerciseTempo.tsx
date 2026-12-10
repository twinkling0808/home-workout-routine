import { useId } from 'react'
import type { Exercise } from '../../lib/types'
import { durationText } from '../../lib/types'
import { cueRate, exerciseSeconds, SPEEDS, type Speed } from '../../lib/tempo'
import { isHold } from '../../lib/movements'
import { previewCounts, stopSpeech } from '../../lib/sound'
import { Icon } from '../Icon'
import './tempo.css'

const names = { 0.75: '느리게', 1: '보통', 1.25: '빠르게' } as const
function SpeedChoice({ label, value, onChange }: {
  label: string; value: Speed; onChange: (speed: Speed) => void
}) {
  const group = useId()
  return <fieldset className="edit-speed-choice"><legend>{label}</legend>
    <div>{SPEEDS.map(speed => <label className="edit-speed-option" key={speed}>
      <input type="radio" name={group} checked={value === speed}
        aria-label={`${label} ${speed}배`} value={speed} onChange={() => onChange(speed)}/>
      <span>{names[speed]} <b>{speed}×</b></span>
    </label>)}</div>
  </fieldset>
}

export function ExerciseTempo({ exercise, onChange }: { exercise: Exercise; onChange: (exercise: Exercise) => void }) {
  const held = isHold(exercise)
  // Video, voice and exercise time share one speed so the counts always line up with the movement.
  const update = (speed: Speed) => {
    stopSpeech()
    onChange(held ? { ...exercise, cue_speed: speed } : { ...exercise, motion_speed: speed, cue_speed: speed })
  }
  const valid = Number.isFinite(exercise.duration) && exercise.duration > 0
  return <section className="edit-tempo" aria-label="동작별 템포 설정">
    <div className="edit-tempo-title"><h4><Icon name="metronome" size={16}/>동작별 템포</h4>
      <span aria-live="polite">{held ? '유지 시간' : '예상 운동 시간'} <b>{valid ? durationText(exerciseSeconds(exercise)) : '—'}</b></span>
    </div>
    <div className="edit-tempo-grid">
      {held && <div className="edit-hold-time"><strong>자세 유지</strong>
        <span>설정한 유지 시간 동안 자세를 유지해요.</span></div>}
      <SpeedChoice label={held ? '구령 속도' : '속도'} value={cueRate(exercise)} onChange={update}/>
    </div>
    <div className="edit-tempo-foot"><p>{held ? '구령 속도는 유지 시간에 영향을 주지 않아요.' :
      '영상·구령·운동 시간이 함께 바뀌어요. 횟수와 휴식은 그대로예요.'}</p>
      <button type="button" onClick={() => previewCounts(cueRate(exercise))}>
        <Icon name="volume" size={14}/>하나, 둘, 셋 듣기</button></div>
  </section>
}
