import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { DEFAULT_TRACK_ID, isTrackId, type TrackId } from './tracks'
const endpoint = 'settings/soundtrack'
const notices = {
  load: '저장한 곡을 불러오지 못했어요. 다시 시도하거나 곡을 선택해 주세요.',
  save: '선택한 곡을 저장하지 못했어요. 지금은 들을 수 있어요. 다음 운동에도 쓰려면 다시 저장해 주세요.',
}
type Failure = keyof typeof notices | ''
async function readTrack(response: Response): Promise<TrackId> {
  if (!response.ok) throw new Error('Soundtrack request failed')
  const data: { track_id?: unknown } | null = await response.json()
  const id = data?.track_id
  if (!isTrackId(id)) throw new Error('Unexpected soundtrack selection')
  return id
}
export function useTrackSelection() {
  const [trackId, setTrackId] = useState<TrackId>(DEFAULT_TRACK_ID)
  const [failure, setFailure] = useState<Failure>('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const choice = useRef<{ id: TrackId } | null>(null)
  const writes = useRef(Promise.resolve())
  useEffect(() => {
    if (choice.current) return
    const controller = new AbortController()
    const mayApply = () => !controller.signal.aborted && !choice.current
    void api(endpoint, { cache: 'no-store', signal: controller.signal }).then(readTrack).then(id => {
      if (mayApply()) setTrackId(id)
    }).catch(() => {
      if (mayApply()) setFailure('load')
    })
    return () => controller.abort()
  }, [loadAttempt])
  const chooseTrack = useCallback((id: TrackId) => {
    const selection = { id }
    choice.current = selection
    setTrackId(id)
    setFailure('')
    // Never overlap PUTs, and skip queued selections already replaced by a newer choice.
    writes.current = writes.current.then(async () => {
      if (choice.current !== selection) return
      try {
        const response = await api(endpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ track_id: id }),
        })
        if (await readTrack(response) !== id) throw new Error('Soundtrack selection not saved')
      } catch {
        if (choice.current === selection) setFailure('save')
      }
    })
  }, [])
  const retrySave = useCallback(() => {
    if (failure === 'save' && choice.current) chooseTrack(choice.current.id)
    if (failure === 'load' && !choice.current) {
      setFailure('')
      setLoadAttempt(n => n + 1)
    }
  }, [chooseTrack, failure])
  return { trackId, chooseTrack, saveNotice: failure ? notices[failure] : '', retrySave }
}
