import type { Exercise } from '../lib/types'
import { durationText } from '../lib/types'
import { exerciseSeconds, motionRate, type Speed } from '../lib/tempo'
import { isHold } from '../lib/movements'
import { Icon } from './Icon'
import '../styles/playback-tempo.css'

type Props = {
  exercise: Exercise
  voiceRate: Speed
  rest: boolean
  onEdit?: () => void
}

export function PlaybackTempo({ exercise, voiceRate, rest, onEdit }: Props) {
  const hold = isHold(exercise)
  return <section className="playback-tempo" aria-label="현재 적용된 동작별 속도">
    <div className="tempo-heading">
      <span className="tempo-symbol" aria-hidden="true"><Icon name="metronome" size={22}/></span>
      <div><h3>동작별 템포</h3>
        <small>{rest ? '다음 동작' : '운동 시간'} · {durationText(exerciseSeconds(exercise))}</small>
      </div>
    </div>
    <dl className="tempo-values">
      <div><dt>{rest ? '다음 동작' : '운동 속도'}</dt>
        <dd aria-label={hold ? `${exercise.duration}초 유지` : `운동 속도 ${motionRate(exercise)}배`}>
          {hold ? <>{exercise.duration}<small>초 유지</small></> : <>{motionRate(exercise)}<small>×</small></>}
        </dd></div>
      <div><dt>{rest ? '휴식 구령' : '구령 속도'}</dt>
        <dd aria-label={`구령 속도 ${voiceRate}배`}>{voiceRate}<small>×</small></dd></div>
    </dl>
    {onEdit && <button type="button" className="tempo-edit" onClick={onEdit} aria-label="동작별 속도 설정 열기">
      <Icon name="settings" size={15}/><span>속도 설정</span>
    </button>}
  </section>
}
