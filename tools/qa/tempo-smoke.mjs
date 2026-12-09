// Fixture API isolated in this test tab. Never create/edit routines or records in the user's DB.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } })
  const fixture = { id: 95271, name: '속도 확인 루틴', category: '전신', exercises: [
    { animation:'stepjack', name:'스텝잭', reps:30, duration:30, rest:5, cue:'스텝잭, 좌우 삼십 회 시작합니다.',
      motion_speed:.75, cue_speed:1.25 },
    { animation:'kickback', name:'트라이셉스 킥백', reps:15, duration:30, rest:0, cue:'트라이셉스 킥백, 열다섯 회 시작합니다.',
      motion_speed:1.25, cue_speed:.75 },
    { animation:'wallsit', name:'월 싯', reps:1, duration:20, rest:100, cue:'월 싯, 이십 초 동안 자세를 유지하세요.',
      motion_speed:.75, cue_speed:.75 },
  ] }
  const records = []
  let stored = structuredClone(fixture)
  // A legacy step opens at 1×; settings are saved per occurrence, not per animation.
  delete stored.exercises[0].motion_speed
  delete stored.exercises[0].cue_speed
  await page.route('**/api/routines', route => route.fulfill({ json:[stored] }))
  await page.route('**/api/routines/*', route => {
    assert.equal(route.request().method(), 'PUT')
    stored = route.request().postDataJSON()
    return route.fulfill({json: stored})
  })
  await page.route('**/api/sessions', route => {
    if (route.request().method() === 'POST') {
      const record = { ...route.request().postDataJSON(), id:1 }
      records.push(record)
      return route.fulfill({ json:record })
    }
    return route.fulfill({ json:records })
  })
  await page.route('**/api/settings/soundtrack', r => r.fulfill({json:{track_id:'first-bounce'}}))
  await page.addInitScript(() => {
    // Drive only the monotonic workout clock; real audio/video loading and intervals remain live.
    window.activeMs = 500
    Object.defineProperty(performance, 'now', { value:() => window.activeMs })
    const tags = new WeakMap()
    window.clips = []
    const read = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = async function() {
      const data = await read.call(this)
      tags.set(data, this.url.split('/').pop())
      return data
    }
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = async function(data) {
      const audio = await decode.call(this, data)
      tags.set(audio, tags.get(data))
      return audio
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function(...args) {
      if (tags.has(this.buffer)) window.clips.push([tags.get(this.buffer), this.playbackRate.value])
      return start.apply(this, args)
    }
    document.addEventListener('playing', event => {
      const el = event.target
      if (el instanceof HTMLAudioElement) window.clips.push([el.currentSrc.split('/').pop(), el.playbackRate])
    }, true)
    const playAudio = HTMLAudioElement.prototype.play
    HTMLAudioElement.prototype.play = function(...args) {
      const playing = playAudio.apply(this, args)
      playing.then(() => window.clips.push([this.currentSrc.split('/').pop(), this.playbackRate]), () => {})
      return playing
    }
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const seek = ms => page.evaluate(value => { window.activeMs = 500 + value }, ms)
  const heard = (file, rate) => page.waitForFunction(([name, speed]) =>
    window.clips.some(([id, r]) => id === name && r === speed), [file, rate], {timeout:8000})
  const rateAt = (selector, rate) => page.waitForFunction(([s,r]) => {
    const v = document.querySelector(s)
    return v && v.readyState >= 2 && v.playbackRate === r
  }, [selector, rate])
  const timerIs = label => page.waitForFunction(text => document.querySelector('.timer-digits')?.textContent === text, label)
  await page.goto(process.env.TEST_BASE || 'http://127.0.0.1:5173/')
  await timerIs('00:30')
  await page.getByRole('button', {name:'동작별 속도 설정 열기'}).click()
  const first = page.locator('.exercise-editor').first()
  assert(await first.getByRole('radio', {name:'운동 속도 1배',exact:true}).isChecked())
  assert(await first.getByRole('radio', {name:'구령 속도 1배',exact:true}).isChecked())
  await page.setViewportSize({width:375,height:812})
  await first.getByRole('radio', {name:'운동 속도 0.75배'}).check()
  await first.getByRole('radio', {name:'구령 속도 1.25배'}).check()
  assert.match(await first.locator('.edit-tempo-title').innerText(), /40초/)
  assert.equal(await page.locator('.exercise-editor').last().getByRole('radio', {name:/운동 속도/}).count(), 0)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await first.getByRole('button', {name:'하나, 둘, 셋 듣기'}).click()
  await heard('count-3.mp3', 1.25)
  await page.getByRole('button', {name:'루틴 저장',exact:true}).click()
  await page.getByText('루틴이 저장되었어요. 스튜디오에서 시작할 수 있어요.').waitFor()
  assert.deepEqual(stored.exercises, fixture.exercises)
  await page.getByRole('button', {name:'스튜디오로',exact:true}).click()
  await page.evaluate(() => { window.clips = [] })
  await page.setViewportSize({width:1280,height:850})
  await timerIs('00:40')
  await rateAt('.workout-body video', .75)
  assert.match(await page.locator('.sequence-summary').innerText(), /1분 29초/)
  await page.getByRole('button', { name:'동작 크게 보기' }).click()
  await rateAt('dialog video', .75)
  await page.getByRole('button', { name:'닫기', exact:true }).click()
  await page.locator('.play-button').click()
  await heard('stepjack.mp3', 1.25)
  await heard('first-bounce.mp3', 1)
  // Wait for the intro to finish before advancing the independent test clock.
  await page.waitForTimeout(3500)
  await seek(7360)
  await page.waitForFunction(() => window.clips.some(([id,r]) => /^count-/.test(id) && r === 1.25))
  await seek(8000)
  await timerIs('00:32')
  await page.locator('.play-button').click()
  const beforePause = await page.locator('.coach-reps').innerText()
  await seek(128000)
  await page.waitForTimeout(180)
  await timerIs('00:32')
  assert.equal(await page.locator('.coach-reps').innerText(), beforePause)
  assert(await page.locator('.workout-body video').evaluate(v => v.paused))
  await page.locator('.play-button').click()
  // 120 s paused must not count toward any phase boundary or history.
  await seek(159980)
  await timerIs('00:01')
  await seek(160000)
  await timerIs('00:05')
  await heard('rest-kickback.mp3', 1.25)
  await rateAt('.workout-body video', 1.25)
  await seek(164990)
  await timerIs('00:01')
  await seek(165000)
  await timerIs('00:24')
  await heard('kickback.mp3', .75)
  await seek(189000)
  await timerIs('00:20')
  await rateAt('.workout-body video', 1)
  await heard('wallsit.mp3', .75)
  await seek(208999)
  await timerIs('00:01')
  assert.equal(records.length, 0)
  await seek(209000)
  await page.getByText('운동 기록이 저장되었어요.', {exact:true}).waitFor()
  assert.equal(records.length, 1)
  assert.equal(records[0].elapsed, 89)
  assert.deepEqual(records[0].routine, fixture)
  await page.getByRole('button', { name:'운동 기록 보기' }).click()
  await page.locator('.record-toggle').click()
  assert.match(await page.locator('.record-details').innerText(), /운동 0.75배 · 구령 1.25배/)
  assert.deepEqual(errors, [])
  console.log('Tempo: video, speech, music, pause, both phase boundaries, hold, totals and history snapshot passed.')
} finally { await browser.close() }
