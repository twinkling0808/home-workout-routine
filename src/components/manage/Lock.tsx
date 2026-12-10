import { useState } from 'react'
import { isLocked, isOwner, registerLink, removePassword, setPassword } from '../../lib/owner'
import { Icon } from '../Icon'

const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const generate = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => alphabet[n % alphabet.length]).join('')

// Lock for the owner's server data. Only the owner (or anyone, while it is still unlocked) sees this.
export function Lock() {
  const [form, setForm] = useState(false)
  const [password, setValue] = useState('')
  const [sure, setSure] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  if (!isOwner()) return null
  const locked = isLocked()
  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    try { await task(); location.reload() } catch { setMessage('저장하지 못했어요. 다시 시도해 주세요.'); setBusy(false) }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(registerLink()); setMessage('다른 기기에서 열면 그 기기가 등록돼요. 링크가 복사됐어요.') }
    catch { window.prompt('이 링크를 복사하세요', registerLink()) }
  }
  return <section className="lock-box" aria-label="잠금">
    <span><Icon name="settings" size={15}/>{locked ? '서버 기록 잠금 켜짐' : '서버 기록 잠금 꺼짐'}</span>
    {!form && <div>
      {locked ? <>
        <button type="button" className="secondary-button" onClick={() => void copy()}>기기 등록 링크 복사</button>
        <button type="button" className="secondary-button" onClick={() => { setForm(true); setSure(false) }}>비밀번호 변경</button>
        {sure ? <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(removePassword)}>해제 확인</button>
          : <button type="button" className="secondary-button" onClick={() => setSure(true)}>잠금 해제</button>}
      </> : <button type="button" className="secondary-button" onClick={() => setForm(true)}>잠금 켜기</button>}
    </div>}
    {form && <form onSubmit={e => { e.preventDefault(); if (password.length >= 8) void run(() => setPassword(password)) }}>
      <input value={password} onChange={e => setValue(e.target.value)} minLength={8} maxLength={128} required
        placeholder="비밀번호 8자 이상" aria-label="새 비밀번호" autoComplete="off" spellCheck={false}/>
      <button type="button" className="secondary-button" onClick={() => setValue(generate())}>무작위</button>
      <button type="submit" className="primary-button" disabled={busy || password.length < 8}>{locked ? '변경' : '잠금 켜기'}</button>
      <button type="button" className="text-button" onClick={() => { setForm(false); setValue('') }}>취소</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>
}
