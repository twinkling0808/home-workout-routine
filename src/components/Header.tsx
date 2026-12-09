import { Icon } from './Icon'
import type { Page } from '../lib/types'
export function Brand() {
  return <span className="brand"><svg width="30" height="30" viewBox="0 0 38 38" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round"><path d="M19 17 6 10M19 17l13-7M19 17 10 34M19 17l9 17"/></g>
    <circle cx="19" cy="6" r="4.2" fill="currentColor"/>
  </svg><span className="brand-text"><small>DAILY</small><b>무브셋<span className="brand-dot">.</span></b></span></span>
}
export function Header({page, navigate}:{page:Page;navigate:(p:Page)=>void}) {
  const date = new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short'}).format(new Date())
  return <header className="site-header"><div className="header-wrap">
    <button className="brand-link" aria-label="데일리 무브셋 운동 스튜디오" onClick={()=>navigate('studio')}><Brand/></button>
    <nav aria-label="주 메뉴">{([
      ['studio','activity','운동 스튜디오'],['history','history','운동 기록'],['settings','settings','루틴 설정'],
    ] as const).map(([id,icon,label])=><button key={id} className={id===page?'selected':''}
      aria-current={id===page?'page':undefined} onClick={()=>navigate(id)}><Icon name={icon} size={18}/>{label}</button>)}</nav>
    <span className="header-date"><Icon name="calendar" size={16}/>{date}</span>
  </div></header>
}
