const skin = '#e7af87'
const skinLight = '#f0c29b'
const ink = '#253c42'
function Arm({x, angle, bend, mirror}: {x:number; angle:number; bend:number; mirror:boolean}) {
  return <g transform={`translate(${x} 77) rotate(${angle})`}>
    <path d="M-8-1Q-10 9-7 22L-6 34Q-2 40 5 34L8 17 8 1Z" fill={skin}/>
    <path d="M-7 9Q-8 23-4 33L-2 34-3 19Z" fill="#cc9776"/>
    <g transform={`translate(0 32) rotate(${bend})`}>
      <path d="M-6-2Q-9 9-5 20L-3 30Q-4 34 2 34L5 24Q9 12 6 1Z" fill={skinLight}/>
      <g transform={`translate(0 29) scale(${mirror?-1:1} 1)`}>
        <path d="M-3 0Q-7 4-6 10l1 7q1 2 2 0l0-7 1 10q2 2 2-1l0-9 1 9q2 2 2-1v-9l1 6q2 1 2-2L5 5l3 5q3 1 2-2L5 0Q1-3-3 0Z" fill={skinLight}/>
        <path d="m-2 4 5 2" stroke="#d4a281" fill="none" strokeWidth=".8"/>
      </g>
    </g>
    <path d="M-10-4Q-11 3-9 16Q0 20 10 15L10 3Q8-6 0-8Z" fill="#2c9990"/>
    <path d="M-9 14Q0 17 10 13l0 3q-9 5-19 1Z" fill="#21867f"/>
  </g>
}
function Leg({left,kneeX,kneeY,footX,footY}: {left:boolean;kneeX:number;kneeY:number;footX:number;footY:number}) {
  const hip = left?88:112
  const s = left?-1:1
  return <g>
    <path d={`M${hip-13} 136 Q${hip-16} 151 ${kneeX-10} ${kneeY} L${footX-6} ${footY-5} Q${footX} ${footY-1} ${footX+6} ${footY-5} L${kneeX+10} ${kneeY+2} Q${hip+13} 161 ${hip+14} 141Z`}
      fill={left?'#293b43':'#34454b'}/>
    <path d={`M${hip+7*s} 149 Q${hip+4*s} 168 ${kneeX+6*s} ${kneeY} L${footX+3*s} ${footY-10}`}
      fill="none" stroke={left?'#42565d':'#526269'} strokeWidth="2.5"/>
    <path d={`m${kneeX-6} ${kneeY-3} 12 -3 -7 6Z`} fill="#20363c" opacity=".65"/>
    <g transform={`translate(${footX} ${footY}) scale(${s} 1)`}>
      <path d="M-5-8h11l-1 11H-6Z" fill="#e3e9e1"/>
      <path d="M-6-2Q-2 0 3-2L6-5l6 8 9 4q4 3 2 6H-8Q-10 8-6-2Z" fill="#f8f7e7"/>
      <path d="M-8 10q12 3 31 0l1 4Q8 17-9 14Z" fill="#68827b"/>
      <path d="m6-1-3 4m6-1-3 4m7-2-4 4" stroke="#8d9d92" strokeWidth="1.5"/>
      <path d="M-6 1q1 6 8 9H-7Z" fill="#cfdbcc"/>
    </g>
  </g>
}
export function Athlete({kind='stepjack',phase=0}: {kind?:string;phase?:number}) {
  const p = (1-Math.cos(phase*Math.PI*2))/2
  const jack=kind==='stepjack',squat=kind==='squat',knee=kind==='kneeup',lunge=kind==='lunge'
  const side=kind==='sidestep',circle=kind==='armcircle'
  const bend=squat?18+p*13:lunge?9+p*9:knee?2:0
  const lean=side?-5+p*8:knee?3:lunge?-3:0
  const spread=jack?35-p*25:squat?35:lunge?42:side?38:18
  const leftAngle=jack?128-p*100:squat?52+p*12:knee?45+p*6:circle?75+p*32:side?65+p*14:32
  const rightAngle=jack?-132+p*100:squat?-52-p*12:knee?-36-p*12:circle?-75-p*32:side?-45-p*10:-28
  return <g transform={`translate(${side?p*4:0} ${bend})`}>
    <Leg left kneeX={squat?60:87-spread*.5} kneeY={squat?180-bend*.5:191}
      footX={89-spread} footY={236-bend-(knee?p*6:0)}/>
    <Leg left={false} kneeX={knee?146:114+spread*.55} kneeY={knee?164-p*10:squat?176:191}
      footX={knee?135:111+spread} footY={knee?210-p*15:236-bend}/>
    <path d="M78 131q20 6 45 0l4 18-13 6-13-7-13 6-13-6Z" fill="#30434a"/>
    <g transform={`rotate(${lean} 98 136)`}>
      <Arm x={79} angle={leftAngle} bend={jack?17:squat?56:knee?75:23} mirror={false}/>
      <Arm x={121} angle={rightAngle} bend={jack?-14:squat?-62:knee?-84:-30} mirror/>
      <path d="M92 61 81 66Q73 69 73 79l6 25-3 33Q101 145 125 136l-4-32 7-24q2-11-12-14l-9-5Z" fill="#329f95"/>
      <path d="m80 71 3 30 6 26 24 9q-20 5-37 1l3-34-6-23Z" fill="#278e87"/>
      <path d="m116 68 6 3q5 16-2 31l-2 25-6-4 4-27Z" fill="#48afa3" opacity=".8"/>
      <path d="m84 111 16 8-14-4m20 12 14-9-7 9m-33 5q21 6 40 0" fill="none" stroke="#2a8c83" strokeWidth="1.6"/>
      <path d="M93 52h15l1 11 6 3q-11 15-26-1l4-3Z" fill={skin}/>
      <path d="m93 54 14 0 1 7q-5 5-15-2Z" fill="#cd9778"/>
      <path d="M88 65q13 10 26 0l2 2q-12 15-29 0Z" fill="#1f7e79"/>
      <path d="m108 80 5-3-2 4h-4Z" fill="#d0e5d8"/>
      <g transform="rotate(-4 99 46)">
        <path d="M84 33q-1-14 14-18 18-4 23 11l-3 18-8 13-19-3Z" fill={ink}/>
        <path d="M89 30q10-1 17-9l10 7 0 13 2 4-4 2q-1 10-10 13-9 0-14-8l-2-8q-6 1-7-6-1-6 4-5l3 4Z" fill={skinLight}/>
        <path d="m91 49 6 7 9 1-3 4q-9-1-13-10Z" fill="#dba682"/>
        <path d="M84 39q-8-12-2-20l-5 1q2-9 16-11l-3-2q18-3 26 5 7 1 5 12-5 7-13 3l-3-5q-5 10-16 10l-1 9-3-1Z" fill={ink}/>
        <path d="M83 23q10-13 25-10-10 0-14 5Z" fill="#3a5054"/>
        <path d="m98 34 5-1m7 0 4 1" stroke="#4d5149" strokeWidth="1.7" strokeLinecap="round"/>
        <ellipse cx="102" cy="37" rx="1.1" ry="1.4" fill={ink}/><ellipse cx="112.5" cy="37" rx="1" ry="1.3" fill={ink}/>
        <path d="m108 37 1 7-3 1m-4 4q4 2 8 0" stroke="#b27f66" strokeWidth="1.15" fill="none" strokeLinecap="round"/>
      </g>
    </g>
  </g>
}
