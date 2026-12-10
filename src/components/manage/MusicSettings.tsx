import { useEffect, useState } from 'react'
import { TrackPicker, type TrackSelection } from '../TrackPicker'
import { ensureTrackReady } from '../../lib/localTracks'
import { getMusicVolume, setMusicVolume, startMusic, stopMusic, unlockAudio } from '../../lib/sound'

// Same song picker as the workout screen's sound dialog, plus volume. Preview plays from the start.
export function MusicSettings({ selection }: { selection: TrackSelection }) {
  const [sampling, setSampling] = useState(false)
  const [issue, setIssue] = useState('')
  const [volume, setVolume] = useState(getMusicVolume)
  const { trackId } = selection
  useEffect(() => {
    if (!sampling) return
    let cancelled = false
    const fail = (message: string) => { setIssue(message); setSampling(false) }
    setIssue('')
    void ensureTrackReady(trackId).then(ready => {
      if (cancelled) return
      if (!ready) fail('이 기기에서 곡을 찾지 못했어요. 다른 곡을 골라 주세요.')
      else startMusic(trackId, null, fail)
    })
    return () => { cancelled = true; stopMusic() }
  }, [sampling, trackId])
  return <section className="music-settings glass">
    <TrackPicker selection={selection} active={false} sampling={sampling} error={issue}
      onPreview={() => { unlockAudio(); setSampling(s => !s) }}/>
    <div className="sound-setting-row"><label htmlFor="settings-volume">배경음악 음량</label><b>{Math.round(volume * 100)}%</b></div>
    <input id="settings-volume" className="volume-range" type="range" min="0" max="100" value={Math.round(volume * 100)}
      onChange={e => { const v = Number(e.target.value) / 100; setVolume(v); setMusicVolume(v) }}/>
  </section>
}
