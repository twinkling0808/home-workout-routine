import { Icon } from './Icon'
import type { Page } from '../lib/types'
export function Brand() {
  return <span className="brand"><svg width="36" height="37" viewBox="0 0 38 38" aria-hidden="true">
    <path d="M3 24 14 5h9L12 24Z" fill="currentColor"/>
    <path d="m13 30 13-23h9L22 30Z" fill="currentColor"/>
    <path d="m24 30 7-12h6l-7 12Z" fill="currentColor" opacity=".52"/>
  </svg><b>루틴온<span className="brand-dot">.</span></b></span>
}
export function Header({page, navigate}:{page:Page;navigate:(p:Page)=>void}) {
  const date = new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short'}).format(new Date())
  return <header className="site-header"><div className="header-wrap">
    <button className="brand-link" aria-label="루틴온 운동 스튜디오" onClick={()=>navigate('studio')}><Brand/></button>
    <nav aria-label="주 메뉴">{([
      ['studio','activity','운동 스튜디오'],['history','history','운동 기록'],['settings','settings','루틴 설정'],
    ] as const).map(([id,icon,label])=><button key={id} className={id===page?'selected':''}
      aria-current={id===page?'page':undefined} onClick={()=>navigate(id)}><Icon name={icon} size={18}/>{label}</button>)}</nav>
    <span className="header-date"><Icon name="calendar" size={16}/>{date}</span>
  </div></header>
}
