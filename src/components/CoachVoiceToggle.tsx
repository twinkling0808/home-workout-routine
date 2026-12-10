import { useState } from 'react'
import { getCoachVoice, setCoachVoice, type CoachVoice } from '../lib/coachVoice'
import { speak, unlockAudio } from '../lib/sound'
const OPTIONS: [CoachVoice, string][] = [['f', '여성'], ['m', '남성']]
// Picks the recorded coach voice and plays a short sample so the difference is heard right away.
export function CoachVoiceToggle() {
  const [voice, setVoice] = useState(getCoachVoice)
  const choose = (next: CoachVoice) => {
    unlockAudio()
    setCoachVoice(next)
    setVoice(next)
    speak('스쿼트, 15회 시작합니다.', .95, { kind: 'squat' })
  }
  return <div className="voice-setting">
    <span id="coach-voice-label">코치 음성</span>
    <div className="voice-toggle" role="radiogroup" aria-labelledby="coach-voice-label">{OPTIONS.map(([id, label]) =>
      <button key={id} type="button" role="radio" aria-checked={voice === id} className={voice === id ? 'active' : ''}
        onClick={() => choose(id)}>{label}</button>)}</div>
  </div>
}
