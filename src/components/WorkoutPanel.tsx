import { useEffect, useState } from 'react'
import type { Routine } from '../lib/types'
import { clock, lengthOf } from '../lib/types'
import { cueRate, motionRate, exerciseSeconds } from '../lib/tempo'
import { SessionTimer } from './SessionTimer'
import { PlaybackTempo } from './PlaybackTempo'
import { currentStep, type Mode } from '../lib/useWorkout'
import { speak, previewCounts, getMusicVolume, setMusicVolume, startMusic, stopMusic, stopSpeech, unlockAudio } from '../lib/sound'
import { koreanCount, spokenNumber } from '../lib/counting'
import { useWorkoutCoach } from '../lib/useWorkoutCoach'
import { useWakeLock } from '../lib/useWakeLock'
import { TrackPicker, type TrackSelection } from './TrackPicker'
import { ensureTrackReady } from '../lib/localTracks'
import { CoachVoiceToggle } from './CoachVoiceToggle'
import { instructions, isHold, automaticCue } from '../lib/movements'
import { ExerciseStage } from './ExerciseStage'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { MAX_SETS } from '../lib/sets'
export function WorkoutPanel({routine, sets, onSets, mode, elapsed, runId, readElapsed, volumeOpen, setVolumeOpen,
  onPlay, onReset, onSettings, trackSelection}: {
  routine: Routine; sets: number; onSets: (n: number) => void; mode: Mode; elapsed: number; onPlay: () => void; onReset: () => void; onSettings: () => void
  runId: string; readElapsed: () => number; volumeOpen: boolean; setVolumeOpen: (open: boolean) => void
  trackSelection: TrackSelection
}) {
  const [voice, setVoice] = useState(true)
  const [music, setMusic] = useState(true)
  const [volume, setVolume] = useState(getMusicVolume)
  const [sampling, setSampling] = useState(false)
  const [musicIssue, setMusicIssue] = useState('')
  const [expanded, setExpanded] = useState(false)
  const step = currentStep(routine, elapsed)
  const shownIndex = step.index + (step.rest ? 1 : 0)
  const perSet = routine.exercises.length / sets
  const setNo = Math.min(sets, Math.floor(shownIndex / perSet) + 1)
  const exercise = routine.exercises[shownIndex]
  const cue = step.rest ? `잠시 휴식하세요. 다음 동작은 ${exercise.name}입니다.` : exercise.cue || automaticCue(exercise)
  const active = mode === 'running'
  const held = isHold(exercise)
  useWakeLock(mode === 'running' || mode === 'paused')
  const playback = active ? 'running' : mode === 'paused' ? 'paused' : 'ready'
  const total = lengthOf(routine)
  const percent = Math.min(100, Math.floor(elapsed / total * 100))
  // Rest belongs to the just-finished step, even though its video introduces the next one.
  const voiceRate = cueRate(routine.exercises[step.index])
  const phrase = () => speak(cue, .95, {kind: exercise.animation, rest: step.rest, rate: voiceRate})
  const { count, visualOnly } = useWorkoutCoach({ runId, stepIndex: step.index, mode, voice, rest: step.rest,
    exercise, cue, phaseStart: step.phaseStart, readElapsed, voiceRate })
  const counting = !step.rest && !held
  const musicMode = active && music ? 'workout' : !active && volumeOpen && sampling ? 'preview' : null
  const trackId = trackSelection.trackId
  useEffect(() => {
    if (!musicMode) return
    let cancelled = false
    const fail = (message: string) => {
      setMusicIssue(message)
      if (musicMode === 'preview') setSampling(false)
      else setMusic(false)
    }
    setMusicIssue('')
    void ensureTrackReady(trackId).then(ready => {
      if (cancelled) return
      if (!ready) fail('이 기기에서 곡을 찾지 못했어요. 다른 곡을 골라 주세요.')
      else startMusic(trackId, musicMode === 'workout' ? runId : null, fail)
    })
    return () => { cancelled = true; stopMusic() }
  }, [musicMode, trackId, runId])
  useEffect(() => { setMusicVolume(volume) }, [volume])
  const listen = () => { unlockAudio(); phrase() }
  const closeSound = () => { setVolumeOpen(false); setSampling(false); if (!active) stopSpeech() }
  const sceneKey = `${routine.id}-${shownIndex}-${step.rest}`
  return <section id="workout-session" tabIndex={-1} className="workout-panel glass" aria-label="선택한 운동">
    <div className="session-heading"><div><span className="eyebrow">현재 선택한 루틴</span>
      <h2>{routine.name}<span className="category-chip">{routine.category}</span>
        <a className="routine-jump" href="#library-title" aria-label="내 루틴 목록으로 이동"><Icon name="chevron" size={16}/></a>
      </h2></div>
      <span role="status" className={`status-chip ${active ? 'live' : ''}`}><i/>{mode === 'idle' ? '준비 완료' :
        mode === 'paused' ? '일시정지' : step.rest ? '휴식 중' : '운동 중'}{sets > 1 && mode !== 'idle' ? ` · ${setNo}/${sets}세트` : ''}</span></div>
    <div className="workout-body"><SessionTimer exercise={exercise} index={shownIndex % perSet} steps={perSet}
      rest={step.rest} remaining={step.remaining} count={count} visualOnly={visualOnly}
      phaseDuration={step.rest ? routine.exercises[step.index].rest : exerciseSeconds(exercise)}/>
    <div className="stage-frame">
      <ExerciseStage key={sceneKey} kind={exercise.animation} name={exercise.name} index={shownIndex}
        playback={playback} rate={motionRate(exercise)} rest={step.rest}
        onExpand={() => setExpanded(true)} onTransport={onPlay}/>
      <div className="cue-line"><span className="cue-tag">{counting && count ? '횟수 구령' : '동작 안내'}</span>
        {counting && count ? <span><b className="spoken-word">{koreanCount(spokenNumber(count))}</b>
          <small className="cue-count">{exercise.name} · {count}회차</small></span> : <span>{cue}</span>}
        <button type="button" onClick={listen} title="현재 구령 듣기" aria-label="현재 구령 듣기">
          <Icon name="volume" size={16}/></button></div>
    </div></div>
    <PlaybackTempo exercise={exercise} voiceRate={voiceRate} rest={step.rest}
      onEdit={mode === 'idle' ? onSettings : undefined}/>
    <div className="progress-section"><div><span>전체 진행률</span><b>{percent}<small>%</small></b></div>
      <div className="progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0}
        aria-valuemax={100} aria-label="전체 진행률"><i style={{width: `${percent}%`}}/></div></div>
    <div className="player-controls"><div className="play-controls">
      <button className="primary-button play-button" onClick={onPlay}><Icon name={active ? 'pause' : 'play'} size={16}/>
        {active ? '일시정지' : mode === 'paused' ? '운동 재개' : '운동 시작'}</button>
      <button className="reset-button" title={mode === 'idle' ? '설정' : '운동 초기화'}
        aria-label={mode === 'idle' ? '선택한 루틴 설정' : '운동 초기화'} onClick={mode === 'idle' ? onSettings : onReset}>
        <Icon name={mode === 'idle' ? 'settings' : 'reset'} size={17}/></button>
      {mode === 'idle' && <div className="set-stepper" role="group" aria-label="세트 수">
        <button type="button" aria-label="세트 줄이기" disabled={sets <= 1} onClick={() => onSets(sets - 1)}>−</button>
        <b>{sets}<small>세트</small></b>
        <button type="button" aria-label="세트 늘리기" disabled={sets >= MAX_SETS} onClick={() => onSets(sets + 1)}>+</button></div>}</div>
      <div className="sound-controls"><button className={!voice ? 'off' : ''} aria-pressed={voice}
        title={`음성 안내 ${voice ? '끄기' : '켜기'}`} onClick={() => { unlockAudio(); stopSpeech(); setVoice(!voice) }}>
        <Icon name={voice ? 'volume' : 'mute'} size={16}/><span>음성 안내</span><i/></button>
      <button className={!music ? 'off' : ''} aria-pressed={music} title={`배경음악 ${music ? '끄기' : '켜기'}`}
        onClick={() => { unlockAudio(); setMusic(!music) }}><Icon name="music" size={16}/><span>배경음악</span><i/></button>
      <button className="volume-adjust" title="사운드 설정" aria-label="사운드 설정" onClick={() => setVolumeOpen(true)}>
        <Icon name="settings" size={15}/><span>곡 선택</span></button></div>
    </div>
    {expanded && <Dialog title={`${exercise.name} · 동작 가이드`} onClose={() => setExpanded(false)} wide>
      <ExerciseStage key={sceneKey} kind={exercise.animation} index={shownIndex} name={exercise.name}
        playback={mode === 'idle' ? 'preview' : playback} rate={motionRate(exercise)} rest={step.rest} onTransport={onPlay}/>
      <p className="expanded-caption"><Icon name="activity" size={16}/>{instructions[exercise.animation]}
        <b>{clock(step.remaining)}</b></p></Dialog>}
    {volumeOpen && <Dialog title="사운드 설정" onClose={closeSound}>
      <TrackPicker selection={trackSelection} active={active} sampling={sampling} error={musicIssue}
        onPreview={() => { unlockAudio(); setSampling(!sampling) }}/>
      <div className="sound-setting-row"><label htmlFor="bg-volume">배경음악 음량</label><b>{Math.round(volume * 100)}%</b></div>
      <input id="bg-volume" className="volume-range" type="range" min="0" max="100" value={Math.round(volume * 100)}
        onChange={e => setVolume(Number(e.target.value) / 100)}/>
      <p className="dialog-subtitle">구령이 나오는 동안에는 음악이 자동으로 작아져요.</p>
      <CoachVoiceToggle/>
      <span className="sound-test-label">구령 미리 듣기 <small>한국어 AI 코치 음성</small></span>
      <div className="sound-test-buttons"><button type="button" className="secondary-button" onClick={listen}>
        <Icon name="volume" size={15}/>{step.rest ? '휴식 안내' : '동작 안내'}</button>
        {!active && <button type="button" className="secondary-button" onClick={() => previewCounts(voiceRate)}>
          <Icon name="repeat" size={15}/>횟수 구령</button>}</div>
      <p className="sound-test-note">{active ? '운동을 잠시 멈추면 숫자 구령과 음악도 미리 들을 수 있어요.' :
        '횟수 구령을 누르면 “하나, 둘, 셋”을 들려드려요.'}</p>
      <button className="primary-button full" onClick={closeSound}>확인</button></Dialog>}
  </section>
}
