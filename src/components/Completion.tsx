import { Icon } from './Icon'
import { targetText } from '../lib/movements'
import { durationText } from '../lib/types'
import { exerciseSeconds, rateSummary } from '../lib/tempo'
import type { WorkoutRecord } from '../lib/types'
export function Completion({record,status,onRetry,onHistory,onReturn}:{
  record:Omit<WorkoutRecord,'id'>;status:string;onRetry:()=>void;onHistory:()=>void;onReturn:()=>void
}) {
  return <section className="completion glass"><div className="finish-icon"><Icon name="flag" size={29}/></div>
    <span className="eyebrow">운동 완료</span><h1>오늘의 운동을 마쳤어요!</h1>
    <p>{record.routine.name}의 모든 동작을 완료했어요.</p>
    <div className="finish-stats"><div><span>완료한 동작</span><strong>{record.routine.exercises.length}<small>개</small></strong></div>
      <div><span>총 소요 시간</span><strong>{durationText(record.elapsed)}</strong></div></div>
    <ol className="detail-list">{record.routine.exercises.map((e,i)=><li key={i}><span><Icon name="check" size={15}/></span>
      <strong>{e.name}</strong><small>설정 {targetText(e)} · {durationText(exerciseSeconds(e))}
        <br/>{rateSummary(e)}</small></li>)}</ol>
    <div className={`save-state ${status==='error'?'error':''}`} role="status">
      <Icon name={status==='saved'?'check':'history'} size={16}/>
      {status==='saved'?'운동 기록이 저장되었어요.':status==='saving'?'운동 기록을 저장하고 있어요.':'저장하지 못했어요. 다시 시도해 주세요.'}
      {status==='error'&&<button className="text-button" onClick={onRetry}>다시 저장</button>}</div>
    <div className="finish-actions"><button className="secondary-button" disabled={status==='saving'} onClick={onReturn}>스튜디오로</button>
      <button className="primary-button" disabled={status!=='saved'} onClick={onHistory}>운동 기록 보기<Icon name="arrow" size={15}/></button></div>
  </section>
}
