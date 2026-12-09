// Offline production only: FFMPEG=/path/to/ffmpeg node tools/sixmove/render.mjs
import { execFileSync } from 'node:child_process'
import { mkdtempSync, renameSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { scores, bars, arrange } from './score.mjs'
import { sr, tone, drums, random } from './instruments.mjs'
const dest=fileURLToPath(new URL('../../public/media/sound/', import.meta.url))
const ffmpeg=process.env.FFMPEG || 'ffmpeg'
function render(score, tmp) {
  const beat=60/score.bpm
  const frames=Math.round(bars*4*beat*sr)
  const music=new Float32Array(2*frames), percussion=new Float32Array(2*frames)
  const rng=random(score.bpm*3169), kit=drums(rng)
  function mix(bus,sig,at,volume,pan) {
    let idx=Math.round(at*sr)%frames
    const l=volume*Math.cos(Math.PI/4*(pan+1)), r=volume*Math.sin(Math.PI/4*(pan+1))
    for(let i=0;i<sig.length;i++) {
      bus[idx*2] += sig[i]*l; bus[idx*2+1] += sig[i]*r
      if(++idx===frames) idx=0 // Wrap instrument tails and stereo reflections over the loop seam.
    }
  }
  arrange(score,(type,at,vol,pan,note,hold) => {
    const sig=kit[type] ? kit[type][Math.floor(rng()*kit[type].length)] : tone(type,note,hold*beat)
    const bus=kit[type] ? percussion : music
    const v=vol*(type==='kick' ? 1 : .95+.10*rng())
    mix(bus,sig,at*beat,v,pan)
    if(['stringLead','glass','mallet','ribbon'].includes(type)) {
      mix(bus,sig,(at+.75)*beat,v*.17,-.57)
      mix(bus,sig,(at+1.50)*beat,v*.071,.52)
    }
    if(!['kick','rubber','drive','pluckbass','hat'].includes(type)) {
      mix(bus,sig,at*beat+.023,v*.111,-.69)
      mix(bus,sig,at*beat+.047,v*.074,.76)
    }
  })
  let power=0,peak=0
  for(let i=0;i<frames;i++) {
    const phase=(i/sr)%beat
    const pump=1-(score.bpm===126 ? .22 : .43)*Math.exp(-phase/.073)
    for(let ch=0;ch<2;ch++) {
      const k=2*i+ch
      const x=Math.tanh(1.32*(music[k]*pump+percussion[k]))
      music[k]=x; power+=x*x; peak=Math.max(peak,Math.abs(x))
    }
  }
  const gain=Math.min(.155/Math.sqrt(power/music.length),.86/peak)
  for(let k=0;k<music.length;k++) music[k]*=gain
  const file=join(tmp,score.id+'.mp3')
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-f','f32le','-ar',String(sr),'-ac','2','-i','pipe:0',
    '-c:a','libmp3lame','-b:a','160k','-write_xing','1','-id3v2_version','3','-metadata','title='+score.title,
    '-metadata','genre='+score.genre,'-metadata','album=6 MOVE Training Mix','-metadata','TBPM='+score.bpm,
    '-metadata','comment=4/4 instrumental; 48 bars',file],{input:Buffer.from(music.buffer)})
  const bytes=execFileSync(ffmpeg,['-v','error','-i',file,'-f','f32le','pipe:1'],{maxBuffer:64*1024*1024})
  const pcm=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
  assert.equal(pcm.length,frames*2,'Gapless stereo length must equal the score')
  let max=0, sum=0
  for(const x of pcm) { max=Math.max(max,Math.abs(x)); sum+=x*x }
  const rms=Math.sqrt(sum/pcm.length)
  assert(max<.98 && rms>.10 && rms<.20,'Unexpected master level')
  // Confirm the actual decoded kick, not just its metadata, at every quarter note.
  const kick=kit.kick[0]
  let matched=0
  for(let q=0;q<bars*4;q++) {
    const frame=Math.round(q*beat*sr)
    let dot=0,a=0,b=0
    for(let j=60;j<2200;j+=7) {
      const ref=kick[j], x=pcm[(frame+j)*2]+pcm[(frame+j)*2+1]
      dot+=ref*x; a+=x*x; b+=ref*ref
    }
    if(dot/Math.sqrt(a*b)>.52) matched++
  }
  assert(matched>=bars*4*.94,`Only ${matched} detected beats`)
  renameSync(file,join(dest,score.id+'.mp3'))
  console.log(`${score.title}: ${score.bpm} BPM, 4/4, ${frames/sr}s; ${matched}/${bars*4} kicks, peak ${max}, RMS ${rms}`)
}
const tmp=mkdtempSync(join(dest,'.mix-'))
try { for(const score of scores) render(score,tmp) } finally { rmSync(tmp,{recursive:true,force:true}) }
