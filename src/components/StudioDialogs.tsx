import { Icon } from './Icon'
import { targetText } from '../lib/movements'
import { Dialog } from './Dialog'
import { durationText } from '../lib/types'
import type { Routine } from '../lib/types'
import { exerciseSeconds, rateSummary } from '../lib/tempo'
export function Guide({onClose}:{onClose:()=>void}) {
  const items=[['layers','루틴 선택','내 루틴에서 원하는 루틴을 누르거나, 선택된 루틴의 운동 시작을 눌러 주세요.'],
    ['activity','동작 따라 하기','동작 영상과 구령에 맞춰 움직이세요. 휴식 중에는 다음 동작이 재생돼요. 시작 전에도 루틴 시퀀스에서 영상을 미리 볼 수 있어요.'],
    ['headphones','한국어 구령과 음악','동작 안내 뒤에 횟수를 세어 드려요. 휴식과 자세 유지 중에는 세지 않아요. 곡 선택에서 운동곡을 고르세요. 운동 중에도 곡을 바꿀 수 있고, 구령이 나올 때는 음악이 작아져요.'],
    ['metronome','동작별 속도 설정','운동 전 속도 설정에서 동작과 구령의 빠르기를 각각 선택하세요. 운동 속도를 낮추면 같은 횟수를 더 오래 수행해요. 휴식과 자세 유지 시간은 바뀌지 않아요.'],
    ['history','기록 확인','마지막 동작을 마치면 기록이 자동 저장돼요. 운동 기록에서 날짜별 내역을 확인하세요.']]
  return <Dialog title="스튜디오 이용 가이드" onClose={onClose}><div className="guide-list">
    {items.map(([icon,title,text],i)=><div key={title}><span className="guide-icon"><Icon name={icon}/></span>
      <section><small>0{i+1} 단계</small><h3>{title}</h3><p>{text}</p></section></div>)}
    </div><button className="primary-button full" onClick={onClose}>알겠어요</button></Dialog>
}
export function RoutineDetails({routine,onClose,onEdit}:{routine:Routine;onClose:()=>void;onEdit:()=>void}) {
  return <Dialog title={routine.name} onClose={onClose}><p className="dialog-subtitle">동작별 설정 횟수와 운동 · 휴식 시간이에요.</p>
    <ol className="detail-list">{routine.exercises.map((e,i)=><li key={i}><span>{String(i+1).padStart(2,'0')}</span>
      <div><strong>{e.name}</strong><small>설정 {targetText(e)} · 운동 {durationText(exerciseSeconds(e))}
        {i<routine.exercises.length-1&&e.rest>0?` · 휴식 ${durationText(e.rest)}`:''}</small>
        <small>{rateSummary(e)}</small></div>
      </li>)}</ol><button className="secondary-button full" onClick={onEdit}><Icon name="settings" size={16}/>루틴 설정 열기</button>
  </Dialog>
}
