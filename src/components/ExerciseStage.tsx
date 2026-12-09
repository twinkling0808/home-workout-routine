import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { mediaPath, instructions } from '../lib/movements'
const swatches = ['#e6eee3', '#e8e9f2', '#f2e8dc', '#eae6f0']
export const categoryIndex = (c: string) => Math.max(0, ['전신', '상체', '하체', '코어'].indexOf(c))
export function Thumbnail({category, kind}: {category: string; kind?: string}) {
  const i = categoryIndex(category)
  const movement = kind || ['stepjack','kickback','goodmorning','crosscrunch'][i]
  return <span className="routine-thumb illustrated-thumb" style={{background: swatches[i]}}>
    <img src={mediaPath(movement, 'thumb')} alt=""/>
  </span>
}
type Playback = 'ready' | 'running' | 'paused' | 'preview'
type Props = {
  kind: string; name: string; index: number; playback: Playback; rest?: boolean; rate?: number
  onExpand?: () => void; onTransport?: () => void
}
function applyRate(video: HTMLVideoElement, rate: number) {
  video.defaultPlaybackRate = rate
  video.playbackRate = rate
  video.preservesPitch = true
}
export function ExerciseStage({kind, name, index, playback, rest, rate = 1, onExpand, onTransport}: Props) {
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState(false)
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4')
  const [blocked, setBlocked] = useState(false)
  const [progress, setProgress] = useState(0)
  useLayoutEffect(() => {
    if (ref.current) applyRate(ref.current, rate)
  }, [rate, kind, format])
  useEffect(() => {
    const video = ref.current
    if (!video) return
    let alive = true
    setBlocked(false)
    if (playback === 'running' || playback === 'preview') {
      video.play().catch(e => { if (alive && e.name !== 'AbortError') setBlocked(true) })
    } else video.pause()
    return () => { alive = false; video.pause() }
  }, [kind, playback, rest, format])
  const play = () => {
    const video = ref.current
    if (!video) return
    if (error) {
      setError(false)
      video.load()
    } else if (onTransport && !blocked && (playback === 'paused' || (playback === 'running' && playing))) {
      onTransport()
      return
    } else if (playing) {
      video.pause()
      return
    }
    applyRate(video, rate)
    void video.play().then(() => setBlocked(false)).catch(() => setBlocked(true))
  }
  const caption = error ? '영상 다시 불러오기' : blocked ? '영상 직접 재생' :
    playback === 'paused' ? '운동 재개' : playing ? '재생 중' : '영상 미리보기'
  return <div className="exercise-stage motion-stage">
    <video ref={ref} src={mediaPath(kind, format)} poster={mediaPath(kind, 'jpg')}
      loop muted playsInline preload="metadata" disablePictureInPicture
      aria-label={`${name} 동작 영상. ${instructions[kind] || ''}`}
      onLoadedMetadata={e => applyRate(e.currentTarget, rate)}
      onLoadedData={() => setError(false)} onError={() => {
        if (format === 'mp4') setFormat('webm')
        else { setError(true); setPlaying(false) }
      }}
      onPlay={() => { setPlaying(true); setBlocked(false) }} onPause={() => setPlaying(false)}
      onTimeUpdate={e => {
        const v = e.currentTarget
        setProgress(v.duration > 0 ? 100 * v.currentTime / v.duration : 0)
      }}/>
    <span className="video-label"><i/><span>{rest ? '다음 동작 가이드' : '동작 가이드'}</span></span>
    <span className="video-index">{String(index + 1).padStart(2, '0')}</span>
    {error && <span className="video-error" role="status">영상을 재생할 수 없어요.</span>}
    <div className="film-controls">
      <button type="button" onClick={play} aria-label={`${name} ${playing ? '일시정지' : caption}`}>
        <Icon name={playing ? 'pause' : 'play'} size={13}/>{caption}
      </button>
      <span className="film-progress" aria-hidden="true"><i style={{width: `${progress}%`}}/></span>
      <span className="film-loop" title="반복 영상"><Icon name="repeat" size={14}/></span>
      {onExpand && <button type="button" className="film-expand" onClick={onExpand} title="동작 크게 보기"
        aria-label="동작 크게 보기"><Icon name="expand" size={16}/></button>}
    </div>
  </div>
}
