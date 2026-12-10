import { isLocalTrackId, type TrackId } from '../lib/tracks'

// Three screen-printed sleeves for one training series; no external artwork.
const sleeves = {
  'first-bounce': { paper: '#ffe9c7', ink: '#bd4934', label: 'BOUNCE', number: '01' },
  'core-flow': { paper: '#cce6df', ink: '#125c59', label: 'FLOW', number: '02' },
  'final-lift': { paper: '#293460', ink: '#e0ee98', label: 'LIFT', number: '03' },
  'golden-storm': { paper: '#f6e3a1', ink: '#8a5a12', label: 'STORM', number: '04' },
  'positive-energy': { paper: '#f7d6cf', ink: '#a33b5a', label: 'ENERGY', number: '05' },
}
// Songs added on this device get a plain sleeve with no printed series number.
const localSleeve = { paper: '#e4ebe6', ink: '#3f6a60', label: 'MY MIX', number: '' }
export function TrackSleeve({ id }: { id: TrackId }) {
  const { paper, ink, label, number } = isLocalTrackId(id) ? localSleeve : sleeves[id]
  return <span className="track-sleeve" aria-hidden="true">
    <svg viewBox="0 0 64 64" width="64" height="64" fill="none" focusable="false">
      <rect width="64" height="64" fill={paper}/>
      <g stroke={ink}>
        {id === 'first-bounce' && Array.from({length: 13}, (_, i) =>
          <ellipse key={i} cx={12 + 3.75 * i} cy={42 - 13 * Math.sin(i * Math.PI / 12)}
            rx="7" ry="12" strokeWidth="1.5" transform="rotate(-13 32 32)"/>)}
        {id === 'core-flow' && Array.from({length: 13}, (_, i) =>
          <path key={i} d={`M-3 ${18 + i * 2.4} C16 ${36 + i * 2.4}, 17 ${3 + i * 2.4}, 36 ${20 + i * 2.4}
            S55 ${29 + i * 2.4}, 68 ${13 + i * 2.4}`} strokeWidth="1.25"/>)}
        {id === 'final-lift' && Array.from({length: 5}, (_, i) =>
          <path key={i} fill={ink} stroke="none" transform={`translate(${i * 9} ${-i * 5.5})`}
            d="M1 51 14 35h12L13 51Z"/>)}
      </g>
      <g fill={ink} fontWeight="800">
        <text x="5" y="9" fontSize="5.2" letterSpacing=".6">6 MOVE</text>
        <text x="59" y="9" fontSize="5.2" textAnchor="end">{number}</text>
        <text x="5" y="60" fontSize="6" letterSpacing="1.1">{label}</text>
      </g>
    </svg>
  </span>
}
