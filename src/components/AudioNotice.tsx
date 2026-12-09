import { useEffect, useState } from 'react'
import { Icon } from './Icon'

export function AudioNotice() {
  const [message, setMessage] = useState('')
  useEffect(() => {
    let timer: number | undefined
    const show = (event: Event) => {
      const text = (event as CustomEvent<string>).detail
      if (typeof text !== 'string') return
      setMessage(text)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setMessage(''), 7000)
    }
    window.addEventListener('studio-audio-notice', show)
    return () => { window.clearTimeout(timer); window.removeEventListener('studio-audio-notice', show) }
  }, [])
  return message ? <div className="audio-notice" role="status"><Icon name="volume" size={16}/>
    <span>{message}</span><button type="button" onClick={() => setMessage('')} aria-label="안내 닫기">
      <Icon name="close" size={14}/></button></div> : null
}
