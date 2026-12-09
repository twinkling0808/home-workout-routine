// Run against the development preview. Does not create, edit or save a routine or session.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  args: ['--no-sandbox','--disable-dev-shm-usage'] })
const base = process.env.TEST_BASE || 'http://127.0.0.1:5173/'
try {
  for (const width of [1280,375]) {
    const page = await browser.newPage({ viewport: {width, height: 820}, isMobile: width===375, hasTouch: width===375 })
    const errors = []
    const clips = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => { if(/\/media\/(sound|coach)\//.test(r.url()) && r.ok()) clips.push(r.url().split('/').pop()) })
    await page.route('**/api/settings/soundtrack', r => r.fulfill({json:{track_id:'first-bounce'}}))
  await page.addInitScript(() => {
      window.startedNodes = []
      window.stoppedNodes = []
      const proto = AudioBufferSourceNode.prototype
      const start = proto.start, stop = proto.stop
      proto.start = function(...args) {
        if (this.buffer?.duration > .1) window.startedNodes.push({loop:this.loop, duration:this.buffer.duration})
        return start.apply(this,args)
      }
      proto.stop = function(...args) {
        window.stoppedNodes.push(this.loop)
        return stop.apply(this,args)
      }
      // Verify bundled cues independently of native Korean speech support.
      Object.defineProperty(window,'speechSynthesis',{configurable:true,value:undefined})
    })
    await page.goto(base)
    const video = page.locator('.workout-body video')
    await video.waitFor()
    await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2)
    assert(await video.evaluate(v => v.paused && !v.error))
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.getByRole('button',{name:'스텝잭 영상 미리보기',exact:true}).click()
    await page.waitForFunction(() => document.querySelector('video').currentTime > .1)
    assert.equal(await page.locator('.timer-digits').innerText(),'00:45')
    await page.locator('.play-button').click()
    await page.waitForFunction(() => window.startedNodes.some(n=>n.loop) && window.startedNodes.some(n=>!n.loop))
    assert(clips.includes('stepjack.mp3') && clips.includes('first-bounce.mp3'))
    await page.locator('.play-button').click()
    await page.waitForFunction(() => document.querySelector('video').paused && window.stoppedNodes.includes(true))
    const stopped = await video.evaluate(v => v.currentTime)
    await page.waitForTimeout(200)
    assert.equal(await video.evaluate(v => v.currentTime),stopped)
    await page.locator('.play-button').click()
    await page.waitForFunction(() => !document.querySelector('video').paused && window.startedNodes.filter(n=>n.loop).length>=2)
    // Advance only the monotonic clock in this test tab, never the persistent workout data.
    await page.evaluate(() => {
      window.actualNow = performance.now.bind(performance)
      window.timeShift = 45000
      Object.defineProperty(performance,'now',{value:()=>window.actualNow()+window.timeShift})
    })
    await page.getByText('남은 휴식 시간',{exact:true}).waitFor()
    await page.waitForFunction(() => document.querySelector('video').currentSrc.includes('kickback.') &&
      document.querySelector('video').currentTime > .1)
    assert(clips.includes('rest-kickback.mp3'))
    await page.evaluate(()=>{ window.timeShift=55000 })
    await page.getByText('운동 중',{exact:true}).waitFor()
    await page.waitForTimeout(200)
    assert(clips.includes('kickback.mp3'))
    await page.locator('.play-button').click()
    // Verify every reference movement in the individual preview sheet.
    for (let n=0;n<6;n++) {
      await page.locator('.film-list li button').nth(n).click()
      await page.waitForFunction(()=>document.querySelector('dialog video')?.currentTime>.1)
      assert(await page.locator('dialog video').evaluate(v=>v.videoWidth===864 && v.muted && v.loop))
      await page.locator('dialog').getByRole('button',{name:'닫기',exact:true}).click()
    }
    await page.getByRole('button',{name:'루틴 설정',exact:true}).click()
    assert(await page.evaluate(() => document.body.scrollWidth <= document.documentElement.clientWidth))
    await page.locator('.edit-video-preview').first().click()
    await page.waitForFunction(()=>document.querySelector('dialog video')?.currentTime>.1)
    await page.locator('dialog').getByRole('button',{name:'닫기',exact:true}).click()
    await page.locator('.cue-input-group input').first().fill('호흡을 맞춰 시작해 보세요.')
    await page.getByRole('button',{name:'1번째 구령 미리 듣기',exact:true}).click()
    await page.waitForSelector('.audio-notice')
    await page.waitForTimeout(200)
    assert(clips.includes('start.mp3'))
    assert.deepEqual(errors,[])
    console.log(`${width}px: preview, six videos, audio graph, pause, resume, rest and next exercise, settings preview, custom cue fallback OK`)
    await page.close()
  }
  const p = await browser.newPage()
  await p.route('**/media/movements/*.mp4', route => route.abort())
  await p.goto(base)
  await p.waitForFunction(()=>document.querySelector('video')?.readyState >= 2 && document.querySelector('video').currentSrc.endsWith('.webm'))
  await p.getByRole('button',{name:'스텝잭 영상 미리보기',exact:true}).click()
  await p.waitForFunction(()=>document.querySelector('video').currentTime>.1)
  console.log('WebM fallback after MP4 failure OK')
} finally { await browser.close() }
