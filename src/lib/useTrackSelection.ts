import { useCallback, useEffect, useRef, useState } from 'react'
import { store } from './store'
import { DEFAULT_TRACK_ID, isLocalTrackId, type LocalTrackId, type TrackId, type TrackInfo } from './tracks'
import { addLocalTrack, listLocalTracks, readLocalChoice, removeLocalTrack, writeLocalChoice } from './localTracks'
const notices = {
  load: '저장한 곡을 불러오지 못했어요. 다시 시도하거나 곡을 선택해 주세요.',
  save: '선택한 곡을 저장하지 못했어요. 지금은 들을 수 있어요. 다음 운동에도 쓰려면 다시 저장해 주세요.',
}
type Failure = keyof typeof notices | ''
export function useTrackSelection() {
  const [trackId, setTrackId] = useState<TrackId>(DEFAULT_TRACK_ID)
  const [localTracks, setLocalTracks] = useState<TrackInfo[]>([])
  const [failure, setFailure] = useState<Failure>('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const choice = useRef<{ id: TrackId } | null>(null)
  const writes = useRef(Promise.resolve())
  useEffect(() => {
    if (choice.current) return
    let stale = false
    const mayApply = () => !stale && !choice.current
    void (async () => {
      const locals = await listLocalTracks()
      if (!mayApply()) return
      setLocalTracks(locals)
      // A song chosen on this device wins over the server's built-in choice.
      const own = readLocalChoice()
      if (own && locals.some(track => track.id === own)) {
        setTrackId(own)
        return
      }
      const server = await store.track()
      if (mayApply()) setTrackId(server)
    })().catch(() => {
      if (mayApply()) setFailure('load')
    })
    return () => { stale = true }
  }, [loadAttempt])
  const chooseTrack = useCallback((id: TrackId) => {
    const selection = { id }
    choice.current = selection
    setTrackId(id)
    setFailure('')
    if (isLocalTrackId(id)) {
      // Songs added on this device never reach the server.
      writeLocalChoice(id)
      return
    }
    writeLocalChoice(null)
    // Never overlap PUTs, and skip queued selections already replaced by a newer choice.
    writes.current = writes.current.then(async () => {
      if (choice.current !== selection) return
      try {
        if (await store.saveTrack(id) !== id) throw new Error('Soundtrack selection not saved')
      } catch {
        if (choice.current === selection) setFailure('save')
      }
    })
  }, [])
  const addLocal = useCallback(async (file: File) => {
    const added = await addLocalTrack(file)
    setLocalTracks(await listLocalTracks())
    chooseTrack(added.id)
  }, [chooseTrack])
  const removeLocal = useCallback(async (id: LocalTrackId) => {
    await removeLocalTrack(id)
    setLocalTracks(await listLocalTracks())
    if (trackId === id) chooseTrack(DEFAULT_TRACK_ID)
  }, [trackId, chooseTrack])
  const retrySave = useCallback(() => {
    if (failure === 'save' && choice.current) chooseTrack(choice.current.id)
    if (failure === 'load' && !choice.current) {
      setFailure('')
      setLoadAttempt(n => n + 1)
    }
  }, [chooseTrack, failure])
  return {
    trackId, chooseTrack, localTracks, addLocal, removeLocal,
    saveNotice: failure ? notices[failure] : '', retrySave,
  }
}
