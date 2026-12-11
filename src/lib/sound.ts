import { resolveCue, type CueOptions } from './audioAssets'
import { playClip, unlockPlayback, updateMusicGain, warmClip, type ClipWindow } from './audioPlayback'
import { COUNT_CLIPS, koreanCount, spokenNumber } from './counting'
import type { TrackId } from './tracks'
import { SPEEDS } from './tempo'
export const AUDIO_NOTICE_EVENT = 'studio-audio-notice'
const TEXT_ONLY = '이 기기에서 맞춤 구령을 읽을 수 없어 화면에 표시해요. 기본 안내 음성이 재생돼요.'
const gain = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
const report = (text: string) => window.dispatchEvent(new CustomEvent<string>(AUDIO_NOTICE_EVENT, { detail: text }))
const blocked = (error: unknown) => error instanceof Error && error.name === 'NotAllowedError'
const cuePlaybackRate = (value?: number) => SPEEDS.find(rate => rate === value) ?? 1
let musicVolume = .45
let ducked = false
let bookmark: { id: TrackId; runId: string; offset: number } | undefined
let musicOwner: { id: TrackId; runId: string } | undefined
let music: ReturnType<typeof playClip> | undefined
let speech: ReturnType<typeof playClip> | undefined
let utterance: SpeechSynthesisUtterance | undefined
let speechTimeout: number | undefined
let cueGeneration = 0
let musicGeneration = 0
export function unlockAudio() {
  unlockPlayback()
  // Some browsers populate the voice list asynchronously after the first query.
  window.speechSynthesis?.getVoices()
}
const effectiveMusicVolume = () => musicVolume * (ducked ? .22 : 1)
export function setDucked(value: boolean) {
  ducked = value
  updateMusicGain(effectiveMusicVolume())
}
export const getMusicVolume = () => musicVolume
export function setMusicVolume(volume: number) {
  musicVolume = gain(volume)
  updateMusicGain(effectiveMusicVolume())
}
// A preview starts at the beginning and never overwrites a paused workout's position.
export function startMusic(id: TrackId, runId: string | null, onFailure: (message: string) => void) {
  if (music) return
  const generation = ++musicGeneration
  musicOwner = runId !== null ? { id, runId } : undefined
  music = playClip(id, {
    loop: true,
    offset: bookmark?.id === id && bookmark.runId === runId ? bookmark.offset : 0,
    volume: effectiveMusicVolume,
    onError: error => {
      if (generation !== musicGeneration) return
      music = undefined
      const message = blocked(error) ? '음악 재생이 차단됐어요. 다시 재생해 주세요.' : '배경음악을 재생하지 못했어요. 다시 시도하거나 다른 곡을 골라 주세요.'
      onFailure(message)
      report(message)
    },
  })
}
export function stopMusic() {
  ++musicGeneration
  if (music) {
    const offset = music.stop()
    if (musicOwner) bookmark = { ...musicOwner, offset }
  }
  musicOwner = undefined
  music = undefined
}
function cancelSynthesis() {
  window.clearTimeout(speechTimeout)
  if (utterance) {
    utterance.onstart = utterance.onend = utterance.onerror = null
    utterance.onpause = utterance.onresume = null
    window.speechSynthesis?.cancel()
    utterance = undefined
  }
}
export function stopSpeech() {
  ++cueGeneration
  speech?.stop()
  speech = undefined
  cancelSynthesis()
  setDucked(false)
}
const speechBusy = () => Boolean(speech || utterance)
export function warmCounts(first: number, target: number) {
  for (let n = first; n <= Math.min(first + 2, target); n++) warmClip(`count-${spokenNumber(n)}`)
}
type CountOptions = { rate?: number; window?: ClipWindow; onEnd?: () => void; onSkip?: () => void }
export function speakCount(n: number, { rate: requestedRate, window: slot, onEnd, onSkip }: CountOptions = {}) {
  if (speechBusy()) { onSkip?.(); return }
  const rate = cuePlaybackRate(requestedRate)
  const generation = ++cueGeneration
  const done = () => {
    if (generation !== cueGeneration) return
    stopSpeech()
    onEnd?.()
  }
  const skip = () => {
    if (generation !== cueGeneration) return
    stopSpeech()
    onSkip?.()
  }
  if (n > COUNT_CLIPS) {
    const synthesizer = window.speechSynthesis
    const voice = synthesizer?.getVoices().find(v => /^ko(?:[-_]|$)/i.test(v.lang))
    if (!voice || typeof SpeechSynthesisUtterance === 'undefined') { skip(); return }
    const text = koreanCount(n)
    // Native TTS has no duration metadata. Budget conservatively and never let it drift into the next count.
    const estimate = (.35 + text.length * .25) / rate
    const fits = () => !slot || (slot.startWithin() > 0 && slot.remaining() >= estimate)
    if (!fits()) { skip(); return }
    const line = utterance = new SpeechSynthesisUtterance(text)
    line.lang = 'ko-KR'
    line.voice = voice
    line.rate = rate
    line.onstart = () => {
      if (generation !== cueGeneration) return
      if (!fits()) { skip(); return }
      window.clearTimeout(speechTimeout)
      speechTimeout = slot ? window.setTimeout(skip, slot.remaining() * 1000) : window.setTimeout(done, 3200 / rate)
      setDucked(true)
    }
    line.onpause = () => { if (generation === cueGeneration) setDucked(false) }
    line.onresume = () => {
      if (generation !== cueGeneration) return
      if (slot && slot.remaining() <= 0) skip()
      else setDucked(true)
    }
    line.onend = done
    line.onerror = skip
    speechTimeout = slot ? window.setTimeout(skip, slot.startWithin() * 1000) : window.setTimeout(done, 3200 / rate)
    try { synthesizer.speak(line) } catch { skip() }
    return
  }
  speech = playClip(`count-${n}`, {
    volume: () => .95, rate, window: slot,
    onStart: () => { if (generation === cueGeneration) setDucked(true) },
    onPause: () => { if (generation === cueGeneration) setDucked(false) },
    onEnd: done,
    onSkip: skip,
    onError: () => {
      if (generation !== cueGeneration) return
      report('횟수 구령을 재생하지 못했어요. 타이머 아래의 횟수를 확인해 주세요.')
      done()
    },
  })
}
// The workout panel reports whether spoken guidance is on, so the end-of-workout line can respect it.
let guidanceOn = true
export const setGuidanceOn = (on: boolean) => { guidanceOn = on }
export const speakFinish = () => { if (guidanceOn) speak('', .95, { clip: 'finish' }) }
export function previewCounts(rate = 1) {
  unlockAudio()
  stopSpeech()
  warmCounts(1, 3)
  const next = (n: number) => speakCount(n, {
    rate,
    onEnd: () => { if (n < 3) speechTimeout = window.setTimeout(() => next(n + 1), 220 / cuePlaybackRate(rate)) },
  })
  next(1)
}
export function speak(text: string, volume = .85, options: CueOptions = {}) {
  stopSpeech()
  unlockAudio() // Also unlocks when invoked directly by the settings preview button.
  const rate = cuePlaybackRate(options.rate)
  const generation = cueGeneration
  const { clips, customized } = resolveCue(text, options)
  const genericClip = clips[0] === 'rest' || clips[0].startsWith('rest-') ? 'rest' : 'start'
  const current = () => generation === cueGeneration
  const done = () => { if (current()) stopSpeech() }
  clips.forEach(warmClip)
  // A cue can be several short recordings (movement name, then count); they play back to back.
  const play = (id: string, isFallback = false, rest: string[] = []) => {
    if (!current()) return
    speech = playClip(id, {
      volume: () => gain(volume), rate,
      onStart: () => { if (current() && volume > 0) setDucked(true) },
      onPause: () => { if (current()) setDucked(false) },
      onEnd: () => { if (rest.length && current()) play(rest[0], isFallback, rest.slice(1)); else done() },
      onError: error => {
        if (!current()) return
        setDucked(false)
        if (id !== genericClip && !blocked(error)) {
          report('동작별 구령을 재생하지 못했어요. 화면의 구령을 확인해 주세요.')
          if (id === clips[0]) play(genericClip, true)
          else done()
          return
        }
        report(blocked(error) ? '음성 재생이 차단됐어요. 음성 안내를 다시 켜거나 화면의 구령을 확인해 주세요.' :
          `${isFallback ? '기본 안내 음성도' : '안내 음성을'} 재생하지 못했어요. 화면의 구령을 확인해 주세요.`)
        done()
      },
    })
  }
  if (!customized) { play(clips[0], false, clips.slice(1)); return }
  const fallback = () => {
    if (!current()) return
    cancelSynthesis()
    setDucked(false)
    report(TEXT_ONLY)
    play(clips[0], true)
  }
  const synthesizer = window.speechSynthesis
  const voice = synthesizer?.getVoices().find(item => /^ko(?:[-_]|$)/i.test(item.lang))
  if (!voice || typeof SpeechSynthesisUtterance === 'undefined') { fallback(); return }
  try {
    const line = utterance = new SpeechSynthesisUtterance(text.trim())
    line.voice = voice
    line.lang = 'ko-KR'
    line.volume = gain(volume)
    line.rate = rate
    line.onstart = () => {
      if (!current()) return
      if (volume > 0) setDucked(true)
      window.clearTimeout(speechTimeout)
      // Guard against a platform voice that never reports end or error.
      speechTimeout = window.setTimeout(done, Math.max(18000, text.length * 260) / rate)
    }
    line.onpause = () => { if (current()) setDucked(false) }
    line.onresume = () => { if (current() && volume > 0) setDucked(true) }
    line.onend = done
    line.onerror = fallback
    speechTimeout = window.setTimeout(fallback, 2400)
    synthesizer.speak(line)
  } catch { fallback() }
}
