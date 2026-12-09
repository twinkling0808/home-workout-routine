import type { Routine } from '../lib/types'
import { lengthOf, durationText } from '../lib/types'
import { Icon } from './Icon'
import { coverKind } from '../lib/movements'
import { Thumbnail } from './ExerciseStage'
import { StudioSound } from './StudioSound'
import type { TrackId } from '../lib/tracks'
export function RoutineLibrary({routines,selected,onSelect,onAdd,onSound,trackId}: {
  routines:Routine[];selected:number;onSelect:(r:Routine)=>void;onAdd:()=>void
  onSound:()=>void;trackId:TrackId
}) {
  return <aside className="library-column">
    <section className="routine-library glass" aria-labelledby="library-title">
      <div className="library-heading"><span className="label-icon"><Icon name="layers" size={18}/></span>
        <h2 id="library-title" tabIndex={-1}>내 루틴</h2><span className="count-badge">{routines.length}</span></div>
      <div className="routine-library-list">{routines.map(r=>
        <button key={r.id} className={`routine-card ${r.id===selected?'active':''}`} onClick={()=>onSelect(r)}
          aria-label={`${r.name} 시작`} aria-pressed={r.id===selected}>
          <Thumbnail category={r.category} kind={coverKind(r)}/>
          <span className="routine-card-info"><strong>{r.name}</strong>
            <span className="routine-meta">동작 {r.exercises.length}개<span>·</span>{durationText(lengthOf(r))}</span></span>
          {r.id===selected&&<span className="selected-indicator"><Icon name="check" size={9}/></span>}
        </button>)}</div>
      <button className="add-routine" onClick={onAdd}><Icon name="plus" size={16}/>새 루틴 만들기</button>
    </section>
    <StudioSound trackId={trackId} onOpen={onSound}/>
  </aside>
}
