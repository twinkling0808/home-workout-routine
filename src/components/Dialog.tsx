import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
export function Dialog({title, children, onClose, wide = false}: {
  title:string; children:ReactNode; onClose:()=>void; wide?:boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(()=>{ const el=ref.current; el?.showModal(); return ()=>el?.close() },[])
  return <dialog className={`dialog ${wide?'wide':''}`} ref={ref} onCancel={e=>{e.preventDefault();onClose()}}
    onClick={e=>{if(e.target===ref.current)onClose()}} aria-label={title}>
    <div className="dialog-inner"><div className="dialog-heading"><h2>{title}</h2>
    <button type="button" className="icon-button" onClick={onClose} aria-label="닫기"><Icon name="close"/></button></div>
    {children}</div></dialog>
}
