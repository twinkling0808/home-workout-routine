// Exercise real audio decoding/playback with an isolated setting; never modify the user's preference or workout records.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage']})
try {
  const p = await browser.newPage({viewport: {width: 1280, height: 850}})
  const ids = ['first-bounce','core-flow','final-lift']
  let setting = ids[0]
  await p.route('**/api/settings/soundtrack', async route => {
    if (route.request().method() === 'PUT') setting = route.request().postDataJSON().track_id
    await route.fulfill({json:{track_id:setting}})
  })
  await p.route('**/api/sessions', r => {
    assert.notEqual(r.request().method(), 'POST', 'No session should finish during this test')
    return r.fulfill({json:[]})
  })
  await p.addInitScript(() => {
    const tags = new WeakMap(), liveMusic = new Set()
    window.sounds = {starts:[], gains:[], live:0}
    const read = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = async function() {
      const bytes = await read.call(this)
      tags.set(bytes, this.url.split('/').pop())
      return bytes
    }
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = async function(bytes) {
      const buffer = await decode.call(this, bytes)
      tags.set(buffer, tags.get(bytes))
      return buffer
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function(...args) {
      if (tags.has(this.buffer)) window.sounds.starts.push({name:tags.get(this.buffer),offset:args[1] ?? 0})
      if (this.loop) liveMusic.add(this)
      window.sounds.live = liveMusic.size
      return start.apply(this,args)
    }
    const stop = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.stop = function(...args) {
      liveMusic.delete(this)
      window.sounds.live = liveMusic.size
      return stop.apply(this,args)
    }
    const gain = AudioParam.prototype.setTargetAtTime
    AudioParam.prototype.setTargetAtTime = function(value,...args) {
      window.sounds.gains.push(value)
      return gain.call(this,value,...args)
    }
  })
  const errors = []
  p.on('pageerror', err => errors.push(err.message))
  const sound = p.getByRole('button',{name:'사운드 설정',exact:true})
  const close = p.getByRole('button',{name:'확인',exact:true})
  const preview = p.getByRole('button',{name:'음악 미리 듣기',exact:true})
  const play = p.locator('.play-button')
  const pick = id => p.locator(`.track-option input[value="${id}"]`)
  const hear = id => p.waitForFunction(name => window.sounds.starts.some(s => s.name === name), `${id}.mp3`)
  const live = n => p.waitForFunction(value => window.sounds.live === value, n)
  await p.goto(process.env.TEST_BASE || 'http://127.0.0.1:5173/')
  await sound.click()
  assert.equal(await p.getByRole('radio').count(), ids.length)
  assert.deepEqual(await p.getByRole('radio').evaluateAll(nodes => nodes.map(n => n.value)), ids)
  assert(await pick(ids[0]).isChecked())
  await preview.click()
  await hear(ids[0])
  for (const id of ids.slice(1)) {
    await pick(id).check()
    await hear(id)
    await live(1)
  }
  await close.click()
  await live(0)
  assert.equal(await p.locator('.timer-digits').innerText(), '00:45')
  assert.equal(setting, ids[2])
  await p.reload()
  await p.getByRole('button',{name:'파이널 리프트 사운드 설정 열기'}).waitFor()
  await play.click()
  await hear(ids[2]); await hear('stepjack'); await live(1)
  await sound.click(); await pick(ids[1]).check(); await hear(ids[1]); await live(1)
  await p.locator('#bg-volume').press('End')
  assert.equal(await p.locator('#bg-volume').inputValue(), '100')
  await close.click()
  await hear('count-1')
  await p.waitForFunction(() => window.sounds.gains.some(g => Math.abs(g-.22) < .001))
  assert(await p.locator('.workout-body video').evaluate(v => !v.paused))
  await play.click(); await live(0)
  const paused = await p.locator('.timer-digits').innerText()
  await sound.click(); await preview.click(); await live(1)
  await close.click(); await live(0)
  assert.equal(await p.locator('.timer-digits').innerText(), paused)
  await play.click(); await live(1)
  await p.waitForFunction(() => window.sounds.starts.filter(s=>s.name==='core-flow.mp3').at(-1)?.offset>0)
  await p.getByTitle('배경음악 끄기',{exact:true}).click(); await live(0)
  await sound.click(); await pick(ids[2]).check(); await close.click(); await live(0)
  assert.equal(await p.getByTitle('음성 안내 끄기').getAttribute('aria-pressed'), 'true')
  await p.getByTitle('배경음악 켜기',{exact:true}).click(); await hear(ids[2]); await live(1)
  await play.click(); await live(0)
  await p.setViewportSize({width:375,height:812})
  await sound.click(); await pick(ids[1]).check()
  assert(await p.evaluate(() => document.documentElement.scrollWidth<=innerWidth &&
    document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth))
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('dialog').count(),0)
  assert.deepEqual(errors,[])
  console.log('All 3 Six Move tracks played; live switching, single-source playback, ducking, persistence, independent mute, pause/resume, mobile and preview passed.')
} finally { await browser.close() }
