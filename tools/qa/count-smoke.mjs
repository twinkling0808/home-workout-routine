// Isolated browser test: only reads existing defaults; never writes or finishes a session.
import assert from 'node:assert/strict'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage']})
try {
  const page = await browser.newPage({viewport:{width:1280,height:870}})
  await page.route('**/api/settings/soundtrack', r => r.fulfill({json:{track_id:'first-bounce'}}))
  await page.addInitScript(() => {
    window.log = {play:[],stop:[],gain:[]}
    const tags = new WeakMap()
    const named = new WeakMap()
    const read = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = async function() {
      const bytes = await read.call(this)
      tags.set(bytes, this.url.split('/').pop())
      return bytes
    }
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = async function(bytes) {
      const buffer = await decode.call(this,bytes)
      named.set(buffer, tags.get(bytes))
      return buffer
    }
    for(const event of ['start','stop']) {
      const fn = AudioBufferSourceNode.prototype[event]
      AudioBufferSourceNode.prototype[event] = function(...args) {
        const clip=named.get(this.buffer)
        if(clip) window.log[event === 'start' ? 'play':'stop'].push(clip)
        return fn.apply(this,args)
      }
    }
    const gain = AudioParam.prototype.setTargetAtTime
    AudioParam.prototype.setTargetAtTime = function(value,...args) {
      window.log.gain.push(value)
      return gain.call(this,value,...args)
    }
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:undefined})
  })
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(process.env.TEST_BASE || 'http://127.0.0.1:5173/')
  const play=page.locator('.play-button')
  const sound=page.getByRole('button',{name:'사운드 설정',exact:true})
  const recorded=()=>page.evaluate(()=>window.log.play)
  const until=clip=>page.waitForFunction(c=>window.log.play.includes(c),clip)
  await sound.click()
  await page.getByRole('button',{name:'횟수 구령',exact:true}).click()
  await until('count-3.mp3')
  assert.deepEqual(await recorded(),['count-1.mp3','count-2.mp3','count-3.mp3'])
  await page.getByRole('button',{name:'확인',exact:true}).click()
  await page.evaluate(()=>{window.log.play=[]})
  await play.click()
  await until('first-bounce.mp3'); await until('count-2.mp3')
  const coach=(await recorded()).filter(id=>id !== 'first-bounce.mp3')
  assert.deepEqual(coach.slice(0,3),['stepjack.mp3','count-1.mp3','count-2.mp3'])
  assert(await page.evaluate(()=>window.log.gain.some(g=>g<.12) && window.log.gain.some(g=>g>.4)))
  await play.click()
  const count=await page.locator('.coach-reps').innerText()
  const paused=(await recorded()).length
  await page.waitForTimeout(1600)
  assert.equal(await page.locator('.coach-reps').innerText(),count)
  assert.equal((await recorded()).length,paused)
  await play.click(); await until('count-3.mp3')
  assert.equal((await recorded()).filter(v=>v==='stepjack.mp3').length,1)
  await page.getByTitle('음성 안내 끄기',{exact:true}).click()
  const muted=(await recorded()).length
  await page.waitForTimeout(2500)
  assert.equal((await recorded()).length,muted)
  await page.getByTitle('음성 안내 켜기',{exact:true}).click()
  await page.waitForFunction(m=>window.log.play.length>m,muted)
  assert.match((await recorded()).at(-1),/^count-\d+\.mp3$/)
  await page.getByTitle('배경음악 끄기',{exact:true}).click()
  assert(await page.evaluate(()=>window.log.stop.includes('first-bounce.mp3')))
  await page.evaluate(()=>{
    const now=performance.now.bind(performance); window.shift=0
    Object.defineProperty(performance,'now',{value:()=>now()+window.shift})
    const [mm,ss]=document.querySelector('.timer-digits').textContent.split(':').map(Number)
    window.shift=(mm*60+ss)*1000
  })
  await until('rest-kickback.mp3')
  const rest=(await recorded()).length
  await page.waitForTimeout(1300)
  assert.equal((await recorded()).length,rest)
  await page.evaluate(()=>{window.shift+=10000})
  await until('kickback.mp3')
  await page.waitForFunction(()=>window.log.play.at(-1)==='count-1.mp3')
  // Jump to the wall sit; holding and rest must never produce a count.
  await page.evaluate(()=>{
    const [m,s]=document.querySelector('.timer-digits').textContent.split(':').map(Number)
    window.shift+=(m*60+s+10+30+10+40+10+35+10)*1000
  })
  await until('wallsit.mp3')
  const held=(await recorded()).length
  await page.waitForTimeout(2000)
  assert.equal((await recorded()).length,held)
  await play.click()
  assert.deepEqual(errors,[])
  console.log('Counts, intros, rest, hold, pause/resume, mute, preview and ducking passed, no session saved.')
} finally {await browser.close()}
