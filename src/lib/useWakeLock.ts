import { useEffect } from 'react'

// Keeps the screen on while `enabled`. The browser drops the lock when the tab is hidden,
// so it is requested again as soon as the page becomes visible.
export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let closed = false
    const acquire = async () => {
      if (closed || document.visibilityState !== 'visible' || lock) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (closed) { void next.release(); return }
        lock = next
        next.addEventListener('release', () => { if (lock === next) lock = null })
      } catch { /* denied (e.g. low battery); the screen simply follows the device setting */ }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void acquire() }
    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
      lock = null
    }
  }, [enabled])
}
