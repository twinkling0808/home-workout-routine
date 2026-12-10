import { Icon } from './Icon'
import { TrackSleeve } from './TrackSleeve'
import { TRACKS, trackById, type TrackId } from '../lib/tracks'
export function StudioSound({ trackId, onOpen }: { trackId: TrackId; onOpen: () => void }) {
  const track = trackById(trackId)
  return <section className="studio-sound" aria-label="스튜디오 사운드">
    <div className="studio-sound-head"><span><Icon name="headphones" size={15}/>6무브 트레이닝 믹스</span>
      <span className="track-bpm">{TRACKS.length}곡</span></div>
    <button className="studio-track" onClick={onOpen} aria-label={`${track.title} 사운드 설정 열기`}>
      <TrackSleeve id={track.id}/>
      <span className="studio-track-title"><strong>{track.title}</strong><small>{track.bpm ? `${track.genre} · ${track.bpm} BPM` : track.genre}</small></span>
      <span className="track-open"><Icon name="list" size={15}/></span>
    </button>
    <div className="shelf-footer"><span className="shelf-stack" aria-hidden="true">
      {TRACKS.filter(t => t.id !== track.id).map(t => <TrackSleeve key={t.id} id={t.id}/>)}</span>
      <button type="button" onClick={onOpen}>다른 곡 고르기<Icon name="arrow" size={12}/></button>
    </div>
  </section>
}
