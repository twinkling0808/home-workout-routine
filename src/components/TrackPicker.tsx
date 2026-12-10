import { useId, useState, type ChangeEvent } from 'react'
import { TRACKS, trackById, type LocalTrackId, type TrackInfo } from '../lib/tracks'
import { ACCEPT_AUDIO, localTrackMessage } from '../lib/localTracks'
import type { useTrackSelection } from '../lib/useTrackSelection'
import { TrackSleeve } from './TrackSleeve'
import { Icon } from './Icon'
export type TrackSelection = ReturnType<typeof useTrackSelection>
type Props = {
  selection: TrackSelection; active: boolean; sampling: boolean; onPreview: () => void; error: string
}
const meta = (track: TrackInfo) => track.bpm ? `${track.genre} · ${track.bpm} BPM` : track.genre
export function TrackPicker({ selection, active, sampling, onPreview, error }: Props) {
  const group = useId()
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const { trackId, chooseTrack, localTracks, addLocal, removeLocal, saveNotice, retrySave } = selection
  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setNotice('')
    setAdding(true)
    try { await addLocal(file) }
    catch (failure) { setNotice(localTrackMessage(failure)) }
    finally { setAdding(false) }
  }
  const onRemove = async (track: TrackInfo) => {
    if (!window.confirm(`'${track.title}' 곡을 이 기기에서 지울까요?`)) return
    setNotice('')
    try { await removeLocal(track.id as LocalTrackId) }
    catch { setNotice('곡을 지우지 못했어요. 다시 시도해 주세요.') }
  }
  return <div className="playlist-picker">
    <fieldset>
      <legend>6무브 트레이닝 믹스 <span>{TRACKS.length + localTracks.length}곡</span></legend>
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
      {localTracks.length > 0 && <div className="playlist-options">{localTracks.map(track => <div key={track.id} className="local-track-row">
        <label className="track-option">
          <input type="radio" name={group} checked={track.id === trackId} value={track.id}
            aria-label={`${track.title}, 내 음악`} onChange={() => chooseTrack(track.id)}/>
          <span className="track-option-body">
            <TrackSleeve id={track.id}/>
            <span className="track-option-text"><strong>{track.title}</strong><small>{meta(track)}</small></span>
            <span className="track-radio" aria-hidden="true">{track.id === trackId && <Icon name="check" size={11}/>}</span>
          </span>
        </label>
        <button type="button" className="local-track-remove" aria-label={`${track.title} 지우기`}
          onClick={() => void onRemove(track)}><Icon name="trash" size={14}/></button>
      </div>)}</div>}
      <div className="local-track-add">
        <label>
          <Icon name="plus" size={13}/>{adding ? '저장하는 중' : '내 음악 추가'}
          <input type="file" accept={ACCEPT_AUDIO} disabled={adding} onChange={event => void onFile(event)}/>
        </label>
        <small>이 기기에만 저장돼요</small>
      </div>
    </fieldset>
    <div className="playlist-audition"><span>{trackById(trackId).mood}</span>
      {!active && <button type="button" aria-pressed={sampling} onClick={onPreview}>
        <Icon name={sampling ? 'pause' : 'play'} size={12}/>{sampling ? '음악 멈추기' : '음악 미리 듣기'}
      </button>}
    </div>
    {error && <p className="playlist-notice" role="status">{error}</p>}
    {notice && <p className="playlist-notice" role="status">{notice}</p>}
    {saveNotice && <div className="playlist-notice" role="status">{saveNotice}
      <button type="button" onClick={retrySave}>다시 시도</button></div>}
  </div>
}
