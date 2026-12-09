import { useId } from 'react'
import { TRACKS, trackById } from '../lib/tracks'
import type { useTrackSelection } from '../lib/useTrackSelection'
import { TrackSleeve } from './TrackSleeve'
import { Icon } from './Icon'
export type TrackSelection = ReturnType<typeof useTrackSelection>
type Props = {
  selection: TrackSelection; active: boolean; sampling: boolean; onPreview: () => void; error: string
}
export function TrackPicker({ selection, active, sampling, onPreview, error }: Props) {
  const group = useId()
  const { trackId, chooseTrack, saveNotice, retrySave } = selection
  return <div className="playlist-picker">
    <fieldset>
      <legend>6무브 트레이닝 믹스 <span>{TRACKS.length}곡</span></legend>
      <p className="playlist-caption">보컬 없는 4/4박자 운동곡이에요. 고른 한 곡을 반복해요.</p>
      <div className="playlist-options">{TRACKS.map(track => <label key={track.id} className="track-option">
        <input type="radio" name={group} checked={track.id === trackId} value={track.id}
          aria-label={`${track.title}, ${track.genre}, ${track.bpm} BPM`} onChange={() => chooseTrack(track.id)}/>
        <span className="track-option-body">
          <TrackSleeve id={track.id}/>
          <span className="track-option-text"><strong>{track.title}</strong>
            <small>{track.genre} <i/> {track.bpm} BPM</small></span>
          <span className="track-radio" aria-hidden="true">{track.id === trackId && <Icon name="check" size={11}/>}</span>
        </span>
      </label>)}</div>
    </fieldset>
    <div className="playlist-audition"><span>{trackById(trackId).mood}</span>
      {!active && <button type="button" aria-pressed={sampling} onClick={onPreview}>
        <Icon name={sampling ? 'pause' : 'play'} size={12}/>{sampling ? '음악 멈추기' : '음악 미리 듣기'}
      </button>}
    </div>
    {error && <p className="playlist-notice" role="status">{error}</p>}
    {saveNotice && <div className="playlist-notice" role="status">{saveNotice}
      <button type="button" onClick={retrySave}>다시 시도</button></div>}
  </div>
}
