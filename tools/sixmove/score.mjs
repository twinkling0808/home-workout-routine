// Original six-phrase instrumental scores. All offsets are quarter notes in a 4/4 bar.
// A chord entry is [bass root, upper voicing]. Hooks have rests instead of vocal hooks.
export const scores = [
  {
    id: 'first-bounce', title: '퍼스트 바운스', genre: 'Upbeat Pop', bpm: 126,
    harmony: [[40,[56,59,64,66]], [39,[54,59,63,66]], [37,[56,59,61,64]], [33,[55+2,59,61,64]]],
    verse: [0,0,1,1,2,2,3,3], lift: [3,1,0,2,3,1,0,0],
    hook: [
      [[.5,68,.5],[1.25,71,.26],[1.75,73,.55],[2.75,71,.68]],
      [[0,71,.73],[1.5,66,.43],[2.25,68,.4],[3,66,.65]],
      [[.5,68,.43],[1.25,71,.33],[1.75,73,.36],[2.5,76,.92]],
      [[0,73,.68],[1,71,.42],[1.75,69,.68],[3,68,.70]],
    ],
  },
  {
    id: 'core-flow', title: '코어 플로우', genre: 'Future House', bpm: 128,
    harmony: [[38,[53,57,60,64]], [43,[55,59,62,64]], [34,[53,57,58,62]], [36,[52,55,60,62]]],
    verse: [0,0,1,1,2,3,0,0], lift: [2,3,0,0,2,1,3,3],
    hook: [
      [[.75,69,.38],[1.5,65,.42],[2.25,67,.24],[2.75,69,.68]],
      [[.5,67,.36],[1.25,71,.36],[2,74,.8]],
      [[.75,70,.36],[1.5,69,.42],[2.5,65,.73]],
      [[.5,67,.48],[1.5,64,.40],[2.25,67,.85],[3.75,69,.17]],
    ],
  },
  {
    id: 'final-lift', title: '파이널 리프트', genre: 'Future House', bpm: 132,
    harmony: [[35,[54,57,59,62]], [31,[54,55,59,62]], [38,[54,57,62,64]], [33,[52,57,59,61]]],
    verse: [0,1,2,3,0,1,3,3], lift: [1,2,3,0,1,2,3,3],
    hook: [
      [[0,71,.81],[1.5,74,.43],[2.25,73,.24],[2.75,71,.82]],
      [[.5,71,.43],[1.25,74,.49],[2,78,1.16]],
      [[0,78,.82],[1.5,76,.4],[2.25,74,.43],[3,73,.64]],
      [[.5,73,.34],[1.25,76,.35],[2,73,.78],[3.25,69,.46]],
    ],
  },
]
export const bars = 48
export function arrange(score, put) {
  const pop = score.id === 'first-bounce'
  const flow = score.id === 'core-flow'
  for (let bar = 0; bar < bars; bar++) {
    const section = Math.floor(bar / 8)
    const chorus = section === 2 || section === 4
    const light = section === 3 && bar % 8 < 4
    const progression = [2,3,4].includes(section) ? score.lift : score.verse
    const chord = progression[bar % 8]
    const [root, notes] = score.harmony[chord]
    const hit = (voice, at, level, pan=0, n=0, hold=0) => put(voice, bar*4+at, level, pan, n, hold)
    for (let q=0; q<4; q++) {
      hit('kick', q, q === 0 ? .90 : .83)
      if (q % 2) hit('clap', q+.011, light ? .31 : .46, -.06)
      hit(q===3 && bar%2===1 && !light ? 'open' : 'hat', q+.5, light ? .11 : .17, .26)
      if (!light) hit('hat', q+.004, .072, .19)
      if ((chorus || pop) && !light) hit('shake', q+.764, q%2 ? .090 : .069, -.42)
    }
    if (bar%4===3) hit('rim', 2.76, .13, -.18)
    if (bar%8===7) {
      hit('rim', 3.525, .21, -.25)
      hit('clap', 3.76, .15, .28)
    }
    if (bar%8===0 && bar!==0) hit('crash', 0, .17, .32)
    // Three independent bass riffs. The lower register carries the hook in the house tracks.
    const bass = light ? [[0,0,1.3],[2.5,7,.60]] : pop ?
      [[0,0,.68],[1.25,7,.28],[1.75,12,.20],[2,0,.58],[2.75,7,.22],[3.5,12,.32]] : flow ?
      [[.5,0,.4],[1.25,12,.24],[1.75,7,.23],[2.5,0,.42],[3.25,0,.19],[3.55,12,.29]] :
      [[0,0,.30],[.51,12,.34],[1.5,0,.33],[2,0,.32],[2.51,7,.30],[3.5,12,.36]]
    for (const [at,interval,length] of bass) {
      hit(pop ? 'pluckbass' : flow ? 'rubber' : 'drive', at, .48, 0, root+interval, length)
    }
    const stabs = light ? [[.04,2.96]] : pop ? [[.02,1.12],[2.01,.67],[3.27,.37]] : flow ?
      [[.26,.31],[1.51,.37],[2.76,.28],[3.5,.31]] : [[.48,.44],[1.5,.45],[2.5,.43],[3.28,.53]]
    for (const [at,length] of stabs) notes.forEach((n,j) =>
      hit(pop ? 'keys' : 'stack', at+j*.008, pop ? .182 : .133, [-.56,.44,-.29,.63][j], n, length))
    if (pop && !light) for (const at of [.52,1.52,2.52,3.52]) notes.slice(1).forEach((n,j) =>
      hit('string', at+.014*j, .127, -.59+.12*j, n, .23))
    if ((chorus || light) && !pop) notes.forEach((n,j) => hit('pad', 0, .069, -.68+j*.44, n, 3.7))
    if (!pop && !flow && !light) {
      const arpeggio = chorus ? [0,2,1,3,2,1] : [0,2,1]
      arpeggio.forEach((j,i) => hit('glass', .25+i*.5, .112, i%2 ? .40 : -.33, notes[j]+12, .25))
    }
    score.hook[chord].forEach(([at,n,length],i) => {
      if (light && i>0) return
      if (section===0 && bar%2===0 && i>1) return
      hit(pop ? 'stringLead' : flow ? 'mallet' : 'ribbon', at, chorus ? .28 : .232, .08, n, length)
      if (chorus && bar%2===1 && i===0) hit('glass', at+.02, .077, -.37, n+12, length*.82)
    })
  }
}
