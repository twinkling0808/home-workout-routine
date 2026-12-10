import { useRef, useState } from 'react'
import { store } from '../../lib/store'
import { isOwner } from '../../lib/owner'
import { Icon } from '../Icon'

// Visitors keep their routines and records on this device, so they can move them with a file.
export function Backup() {
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  if (isOwner()) return null
  const download = async () => {
    try {
      const data = await store.exportBackup()
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `moveset-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      setMessage('')
    } catch { setMessage('백업 파일을 만들지 못했어요.') }
  }
  const upload = async (picked?: File) => {
    if (!picked) return
    try {
      const done = store.importBackup(JSON.parse(await picked.text()))
      setMessage(`루틴 ${done.routines}개, 기록 ${done.sessions}건을 불러왔어요.`)
      window.setTimeout(() => location.reload(), 900)
    } catch { setMessage('올바른 백업 파일이 아니에요.') }
    if (file.current) file.current.value = ''
  }
  return <section className="backup-box" aria-label="백업"><span><Icon name="history" size={15}/>이 기기에 저장돼요</span>
    <div><button type="button" className="secondary-button" onClick={() => void download()}>백업 저장</button>
      <button type="button" className="secondary-button" onClick={() => file.current?.click()}>백업 불러오기</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => void upload(e.target.files?.[0])}/></div>
    {message && <p role="status">{message}</p>}</section>
}
