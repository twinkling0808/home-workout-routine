import { audioUrl } from './audioAssets'
import { isMusicId } from './tracks'
import { onCoachVoiceChange } from './coachVoice'
type Playback = { stop: () => number }
export type ClipWindow = { remaining: () => number; startWithin: () => number }
type ClipOptions = {
  loop?: boolean; offset?: number; rate?: number; window?: ClipWindow
  volume: () => number; onStart?: () => void; onPause?: () => void; onEnd?: () => void; onSkip?: () => void
  onError: (error: unknown) => void
}
let context: AudioContext | undefined
let musicGain: GainNode | undefined
let musicElement: HTMLAudioElement | undefined
const decoded = new Map<string, Promise<AudioBuffer>>()
const isRunning = (ctx: AudioContext) => ctx.state === 'running'
// Recorded cues are cached per voice; a new voice must not reuse the old decoded clips.
onCoachVoiceChange(() => { for (const key of decoded.keys()) if (!isMusicId(key)) decoded.delete(key) })
export function unlockPlayback() {
  try {
    const AudioEngine = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if ((!context || context.state === 'closed') && AudioEngine) {
      context = new AudioEngine()
      decoded.clear()
      // iOS versions that require a source to start inside the first gesture receive a silent frame.
      const primer = context.createBufferSource()
      primer.buffer = context.createBuffer(1, 1, context.sampleRate)
      primer.connect(context.destination)
      primer.onended = () => primer.disconnect()
      primer.start()
    }
    // Keep resume synchronous with the click; loading/decoding can happen later.
    if (context && !isRunning(context)) void context.resume().catch(() => {
      // Actual play retries through the media-element route and reports failure if both routes fail.
    })
  } catch {
    // Some embedded browsers only expose basic media elements.
  }
}
function loadClip(ctx: AudioContext, id: string) {
  const cached = decoded.get(id)
  if (cached) return cached
  // Long stereo loops are much larger once decoded. Keep only the chosen track and the short cues.
  if (isMusicId(id)) {
    for (const key of decoded.keys()) if (isMusicId(key)) decoded.delete(key)
  }
  const request = fetch(audioUrl(id), { signal: globalThis.AbortSignal?.timeout?.(8000) }).then(response => {
    if (!response.ok) throw Error(`Audio request failed (${response.status})`)
    return response.arrayBuffer()
  }).then(bytes => ctx.decodeAudioData(bytes)).catch(error => {
    if (decoded.get(id) === request) decoded.delete(id)
    throw error
  })
  decoded.set(id, request)
  return request
}
export function warmClip(id: string) {
  if (context) void loadClip(context, id).catch(() => { /* A later play can retry or use an audio element. */ })
}
export function updateMusicGain(volume: number) {
  if (musicGain && context) {
    const gain = musicGain.gain
    gain.cancelScheduledValues(context.currentTime)
    gain.setTargetAtTime(volume, context.currentTime, .035)
  }
  if (musicElement) musicElement.volume = volume
}
export function playClip(id: string, options: ClipOptions): Playback {
  const ctx = context
  const rate = options.rate ?? 1
  const slot = options.window
  let stopped = false
  let source: AudioBufferSourceNode | undefined
  let gain: GainNode | undefined
  let element: HTMLAudioElement | undefined
  let startedAt = 0
  let offset = options.offset ?? 0
  let playTimeout: number | undefined
  const dispose = (stopNode: boolean) => {
    if (source) {
      source.onended = null
      if (stopNode) source.stop()
      source.disconnect()
    }
    gain?.disconnect()
    if (musicGain && gain === musicGain) musicGain = undefined
    if (element) {
      element.onended = element.onerror = element.oncanplay = element.onplaying = element.onwaiting = null
      element.pause()
      element.removeAttribute('src')
      element.load()
      if (element === musicElement) musicElement = undefined
    }
    window.clearTimeout(playTimeout)
  }
  const finish = (error?: unknown) => {
    if (stopped) return
    stopped = true
    dispose(Boolean(error))
    if (error) options.onError(error)
    else options.onEnd?.()
  }
  const skip = () => {
    if (stopped) return
    stopped = true
    dispose(true)
    options.onSkip?.()
  }
  const fits = (duration: number) => !slot || (slot.startWithin() > 0 &&
    Number.isFinite(duration) && duration / rate + .035 <= slot.remaining())
  const playElement = () => {
    if (stopped) return
    element = new Audio(audioUrl(id))
    const media = element
    media.loop = Boolean(options.loop)
    media.defaultPlaybackRate = rate
    media.playbackRate = rate
    media.preservesPitch = true
    media.volume = options.volume()
    if (options.loop) musicElement = media
    if (offset) media.currentTime = offset
    media.onended = () => finish()
    media.onerror = () => finish(media.error ?? Error('Audio playback failed'))
    let started = false
    media.onwaiting = () => { if (started && !stopped) options.onPause?.() }
    media.onplaying = () => {
      if (stopped) return
      if (!started) {
        if (!fits(media.duration - media.currentTime)) { skip(); return }
        started = true
        window.clearTimeout(playTimeout)
        // A stalled fallback must not carry a count into the next repetition.
        if (slot) playTimeout = window.setTimeout(skip, slot.remaining() * 1000)
      } else if (slot && (media.duration - media.currentTime) / rate > slot.remaining()) {
        skip(); return
      }
      options.onStart?.()
    }
    const start = () => {
      media.oncanplay = null
      if (stopped) return
      if (!fits(media.duration)) { skip(); return }
      void media.play().catch(finish)
    }
    if (slot) {
      media.preload = 'auto'
      if (media.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) queueMicrotask(start)
      else media.oncanplay = start
    } else {
      playTimeout = window.setTimeout(() => finish(Error('Audio load timed out')), 8000)
      start()
    }
  }
  const playBuffer = async () => {
    if (!ctx) { playElement(); return }
    let buffer: AudioBuffer
    try { buffer = await loadClip(ctx, id) }
    catch { playElement(); return } // Some browsers decode only through the media element.
    if (stopped) return
    if (!isRunning(ctx)) {
      if (slot) { playElement(); return }
      // resume() during the click can settle after the first cached decode.
      await new Promise<void>(resolve => window.setTimeout(resolve, 200))
      if (stopped) return
      if (!isRunning(ctx)) { playElement(); return }
    }
    if (!fits(buffer.duration)) { skip(); return }
    window.clearTimeout(playTimeout)
    offset %= buffer.duration
    const node = ctx.createBufferSource()
    gain = ctx.createGain()
    gain.gain.value = options.volume()
    node.buffer = buffer
    node.playbackRate.value = rate
    node.loop = Boolean(options.loop)
    node.connect(gain)
    gain.connect(ctx.destination)
    node.onended = () => finish()
    startedAt = ctx.currentTime
    node.start(startedAt, offset)
    source = node
    if (options.loop) musicGain = gain
    if (slot) playTimeout = window.setTimeout(skip, slot.remaining() * 1000)
    options.onStart?.()
  }
  // Time out the decode too; a delayed request must not block the following counts.
  if (slot) playTimeout = window.setTimeout(skip, Math.max(0, slot.startWithin()) * 1000)
  void playBuffer().catch(error => finish(error ?? Error('Audio playback failed')))
  return {
    stop() {
      if (stopped) return offset
      const played = element?.currentTime ?? (source && ctx ?
        (offset + (ctx.currentTime - startedAt) * rate) % (source.buffer?.duration || 1) : offset)
      stopped = true
      dispose(true)
      return played
    },
  }
}
