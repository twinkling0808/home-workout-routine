// Band-limited wavetable instruments and a locally synthesized, deterministic drum kit.
export const sr = 44100
const tau = Math.PI*2
const size = 4096
const membrane = t => Math.exp(-t/.047)
export function random(seed) {
  return () => { seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296 }
}
const tableCache = new Map()
function table(type, f) {
  const key = `${type}:${f}`
  if (tableCache.has(key)) return tableCache.get(key)
  const out = new Float32Array(size+1)
  const rolloff = { stack:2600, string:2650, stringLead:2900, ribbon:2150, pad:1180 }
  for (let k=1; k<=26 && k*f<sr*.46; k++) {
    let amplitude = 1 / (k * Math.sqrt(1+(k*f/rolloff[type])**6))
    if (type.startsWith('string')) amplitude *= Math.sin(Math.PI*k*.20)*Math.sin(Math.PI*k*.14)*3.5
    if (type==='ribbon') amplitude *= k%2 ? 1 : .21
    for (let j=0; j<size; j++) out[j] += amplitude*Math.sin(tau*k*j/size)
  }
  out[size] = out[0]
  tableCache.set(key,out)
  return out
}
function sample(tbl,phase) {
  const i=Math.floor(phase)
  const j=i & (size-1)
  return tbl[j]+(tbl[j+1]-tbl[j])*(phase-i)
}
const cache = new Map()
export function tone(type,note,hold) {
  const key = `${type}:${note}:${hold}`
  if (cache.has(key)) return cache.get(key)
  const f=440*2**((note-69)/12)
  const attack = type==='pad' ? .105 : type==='ribbon' ? .017 : .006
  const release = type==='pad' ? .29 : type.includes('bass') || type==='rubber' || type==='drive' ? .042 : .107
  const end = hold+release
  const out = new Float32Array(Math.ceil(end*sr))
  const wavetable=['stack','string','stringLead','pad','ribbon'].includes(type) && table(type,f)
  let lp = 0
  for (let i=0;i<out.length;i++) {
    const t=i/sr, p=t*tau*f
    const env = Math.sin(Math.PI/2*Math.min(1,t/attack))**2 * Math.min(1,(end-t)/release)**2
    let y
    if (wavetable) {
      const ph=t*f*size
      const stereoDetune=type==='stack' || type==='ribbon' || type==='pad'
      y = stereoDetune ? .48*sample(wavetable,ph)+.29*sample(wavetable,ph*1.003+193)+
        .23*sample(wavetable,ph*.997-124) : sample(wavetable,ph)
      const cutoff=type==='stack' ? 660+3400*Math.exp(-t/.085) : type==='pad' ? 780 : 1200+2400*Math.exp(-t/.14)
      lp += (1-Math.exp(-tau*cutoff/sr))*(y-lp)
      y=lp*(type.startsWith('string') ? Math.exp(-t/(type==='string' ? .078 : .41)) : 1)
      if (type==='stringLead') y += .29*Math.sin(p*.999)*Math.exp(-t/.31)
    } else if (type==='rubber' || type==='drive' || type==='pluckbass') {
      // Tuned FM with a quickly closing envelope instead of a constant buzzing oscillator.
      const bite = type==='rubber' ? 2.1 : type==='drive' ? 1.22 : .47
      y=.72*Math.sin(p+(.13+bite*Math.exp(-t/.073))*Math.sin(2*p))+.27*Math.sin(p)
      y+=.22*Math.sin(p*2)*Math.exp(-t/.19)+.095*Math.sin(p*3)*Math.exp(-t/.14)
      y*=.66+.34*Math.exp(-t/.18)
    } else {
      const glass=type==='glass', mallet=type==='mallet'
      y=Math.sin(p+Math.sin(p*(glass ? 3.002 : 1.999))*(mallet ? 1.11 : .66)*Math.exp(-t/.12))
      y*=Math.exp(-t/(glass ? .22 : mallet ? .35 : .6))
      y+=.22*Math.sin(p*2.003)*Math.exp(-t/.17)+.12*Math.sin(p*3.998)*Math.exp(-t/.069)
    }
    out[i]=Math.tanh(y*1.16)*env
  }
  cache.set(key,out)
  return out
}
export function drums(rng) {
  const kit={}
  const tails={kick:.31,clap:.26,rim:.16,hat:.09,open:.22,shake:.13,crash:.83}
  for (const [name,end] of Object.entries(tails)) {
    kit[name]=Array.from({length:name==='kick' ? 1 : 5}, () => {
      const wave=new Float32Array(Math.ceil(end*sr))
      let air=0, smooth=0, body=0
      for (let i=0;i<wave.length;i++) {
        const t=i/sr, white=rng()*2-1
        air+=.57*(white-air); smooth+=.25*(white-smooth); body+=.07*(air-body)
        let y=0
        if(name==='kick') {
          const p=tau*(49*t+.024*114*(1-Math.exp(-t/.024)))
          y=(Math.sin(p)+.23*Math.sin(2*p)*membrane(t))*Math.exp(-t/.092)+.11*white*Math.exp(-t/.004)
        } else if(name==='clap') {
          for(const d of [0,.012,.025]) if(t>=d) y+=(air-body)*.88*Math.exp(-(t-d)/.010)
          y+=(air-body)*.78*Math.exp(-Math.abs(t-.031)/.056)
          y+=.125*Math.sin(tau*177*t)*Math.exp(-t/.041)
        } else if(name==='rim') {
          y=(.44*Math.sin(tau*378*t)+.31*Math.sin(tau*522*t)+.24*(air-body))*Math.exp(-t/.026)
        } else {
          const time={hat:.018,open:.068,shake:.034,crash:.196}[name]
          y=((white-smooth)*.81+.15*Math.sin(t*tau*6311)*Math.sin(t*tau*8891))*Math.exp(-t/time)
          if(name==='shake') y*=1-Math.exp(-t/.011)
        }
        wave[i]=Math.tanh(y*1.55)*Math.min(1,t/.0017,(end-t)/.018)
      }
      return wave
    })
  }
  return kit
}
