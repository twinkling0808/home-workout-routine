import { useId } from 'react'
function Plant() {
  return <g transform="translate(449 226)">
    <ellipse cx="4" cy="31" rx="30" ry="3.5" fill="#94b8a8" opacity=".26"/>
    <path d="M0 8Q-3-24-16-43M1 6q10-31 23-43M0 4Q0-33 6-57M-2 4Q-17-15-22-19m24 22q8-16 27-21" fill="none" stroke="#668e77" strokeWidth="2.2"/>
    <path d="M-10-24q-22-5-20-30 19 5 20 30Z" fill="#84ac90"/>
    <path d="M0-16q-14-19 1-48 9 25-1 48Z" fill="#75a28a"/>
    <path d="M7-28q0-28 17-39 6 27-17 39Z" fill="#9cbb93"/>
    <path d="M12-17q4-24 26-25-3 19-26 25Z" fill="#638f77"/>
    <path d="M-4-6q-23-3-35-24 26 0 35 24Z" fill="#92b39a"/>
    <path d="M6-3q7-16 32-15-12 14-32 15Z" fill="#7ca18a"/>
    <path d="M-17 0h34l-5 29q-12 5-24 0Z" fill="#e4e7d8"/>
    <path d="M7 1h10l-5 28q-5 2-10 2Z" fill="#c8d4c4"/>
    <rect x="-18" y="-2" width="36" height="5" rx="2" fill="#f1f0df"/>
  </g>
}
export function Room() {
  const id = useId().replace(/:/g,'')
  return <g>
    <defs>
      <linearGradient id={`wall${id}`} x2="1" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#d5e7d9"/><stop offset=".6" stopColor="#e5efe3"/><stop offset="1" stopColor="#d8e6d9"/>
      </linearGradient>
      <linearGradient id={`floor${id}`} x1="0" y1="0" x2=".35" y2="1">
        <stop stopColor="#d7ded0"/><stop offset="1" stopColor="#ecede0"/>
      </linearGradient>
      <clipPath id={`window${id}`}><rect x="-6" y="25" width="137" height="163"/></clipPath>
    </defs>
    <rect x="-180" y="-100" width="900" height="450" fill={`url(#wall${id})`}/>
    <path d="M-100 249h800v170h-800Z" fill={`url(#floor${id})`}/>
    <path d="M-280 242h1100v6H-280Z" fill="#c5d7c8"/>
    <path d="M-20 243h600" stroke="#e7eee1" strokeWidth="3"/>
    <g fill="none" stroke="#b5c9b9" strokeWidth="1" opacity=".46">
      <path d="m40 250-95 90m185-90-36 90m139-90 17 90m89-90 68 90m37-90 130 90M-25 282h600m-600 34h600"/>
    </g>
    <path d="m-65 71 170-13 184 190H120Z" fill="#fffdeb" opacity=".26"/>
    <path d="m-10 156 139-28 122 119H99Z" fill="#ffffef" opacity=".35"/>
    <path d="m124 251 161 0 60 43-178 3Z" fill="#fffde8" opacity=".31"/>
    <rect x="-18" y="13" width="161" height="187" rx="2" fill="#bed0bf"/>
    <rect x="-18" y="11" width="158" height="183" fill="#f2f2e6"/>
    <g clipPath={`url(#window${id})`}>
      <rect width="140" height="195" fill="#d5e6dc"/>
      <path d="M-20 152q41-12 65-40t43 4q29-27 66-28v105H-20Z" fill="#b7cebb"/>
      <path d="M-28 157q26-36 47-26 33-8 54 24 33-30 68-24v70H-28Z" fill="#a6c2ab"/>
      <path d="M-1 172q18-24 35-15 21-15 42 4 23-19 58-11v47H-1Z" fill="#96b79d"/>
      <path d="M39 22v180m53-180v180M-4 85h141M-4 141h141" stroke="#ebf0e2" strokeWidth="6"/>
      <path d="M43 22v177m53-177v180M0 89h135" stroke="#b4cbb9" strokeWidth="1.4"/>
    </g>
    <path d="M-15 191h159l7 5H-15Z" fill="#f3f2e5"/>
    <path d="M-15 196h166v5H-15Z" fill="#bacbb8"/>
    <g opacity=".65"><rect x="351" y="66" width="40" height="53" rx="1" fill="#c0d1c0"/>
      <rect x="354" y="69" width="34" height="47" fill="#f4f2e7"/>
      <path d="M360 101q0-17 12-18 12 3 10 18Z" fill="#abc7b2"/>
      <path d="M360 106h22m-22 3h15" stroke="#9bb4a2" strokeWidth="1.6"/>
    </g>
    <g transform="translate(25 229)">
      <path d="m-12 17 66-4 17 5-66 5Z" fill="#a8b9ac" opacity=".46"/>
      <path d="m-8 2 53-4 15 7-52 5Z" fill="#c8c8b0"/><path d="M6 9 58 4v5L6 15Z" fill="#adaf99"/>
      <path d="M-8 4h4v17h-4Zm61 4h4v11h-4Z" fill="#a6b6a5"/>
      <g transform="translate(3 -4) rotate(-4)"><path d="M0-8h29q10 1 10 8t-10 7H0Z" fill="#acc6b8"/>
        <ellipse cy="0" rx="8" ry="8" fill="#89aa99"/><ellipse cy="0" rx="4.3" ry="4.3" fill="#b6cbbd"/>
        <circle r="2" fill="#6a9180"/></g>
    </g>
    <Plant/>
    <path d="m144 265 204-2 50 19q3 3-2 4l-282 1q-5 0-2-3Z" fill="#a7bfae"/>
    <path d="m143 262 205-1 49 20q2 2-3 2l-283 1q-4 0 0-3Z" fill="#8fb7a5"/>
    <path d="m147 265 197-1 39 15-257 1Z" fill="none" stroke="#a6c6b3" strokeWidth="1.15"/>
    <ellipse cx="256" cy="274" rx="69" ry="4.5" fill="#648d77" opacity=".22"/>
  </g>
}
