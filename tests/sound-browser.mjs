// Measure the actual output of the Web Audio mix. No system volume or microphone access.
import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const root = process.env.BASE || 'http://127.0.0.1:4760/'
const browser = await launch()
const p = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
await mkdir('.tmp/music', { recursive: true })
const errors = []
p.on('pageerror', (e) => {
  if (!e.stack?.includes('@vite/client')) errors.push(e.message)
})
p.setDefaultTimeout(35000)
try {
  await p.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (...args) {
      const ctx = this.context
      if (args[0] === ctx.destination && !window.meter) {
        const meter = ctx.createAnalyser()
        meter.fftSize = 4096
        connect.call(this, meter)
        window.meter = meter
        window.ctx = ctx
        window.levels = async (ms) => {
          let peak = 0,
            power = 0,
            n = 0
          const values = new Float32Array(meter.fftSize)
          const finish = performance.now() + ms
          do {
            meter.getFloatTimeDomainData(values)
            for (const v of values) {
              peak = Math.max(peak, Math.abs(v))
              power += v * v
              n++
            }
            await new Promise((r) => setTimeout(r, 45))
          } while (performance.now() < finish)
          return { peak, rms: Math.sqrt(power / n) }
        }
        if (window.MediaRecorder && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          const stream = ctx.createMediaStreamDestination()
          connect.call(this, stream)
          window.rec = new MediaRecorder(stream.stream, {
            mimeType: 'audio/webm;codecs=opus',
            audioBitsPerSecond: 128000,
          })
          const output = []
          rec.ondataavailable = (e) => output.push(e.data)
          window.capture = new Promise((resolve) => {
            rec.onstop = async () => {
              const data = new Uint8Array(await new Blob(output).arrayBuffer())
              let bytes = ''
              for (let i = 0; i < data.length; i += 16384)
                bytes += String.fromCharCode(...data.subarray(i, i + 16384))
              resolve(btoa(bytes))
            }
          })
          rec.start()
        }
      }
      return connect.apply(this, args)
    }
  })
  await p.goto(root + '?seed=112', { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6')
  await p.locator('[data-act=settings]:visible').first().tap()
  await p.waitForFunction(() => window.ctx?.state === 'running')
  const check = async (label, silent = false, duration = 900) => {
    await p.waitForTimeout(320)
    const v = await p.evaluate((ms) => levels(ms), duration)
    console.log(label, v)
    if (silent) assert(v.peak < 0.0002, label + ' leak')
    else assert(v.rms > 0.0006 && v.peak < 0.96, label + ' missing or clipping')
  }
  await check('menu', false, 3400)
  const mute = p.locator('[data-setting=muted]')
  await p.screenshot({ path: '.tmp/music/settings.jpg', quality: 92 })
  await mute.tap()
  await check('master', true)
  await mute.tap()
  await check('unmuted')
  const set = async (k, v) =>
    p.locator('[data-setting=' + k + ']').evaluate((el, v) => {
      el.value = v
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, String(v))
  await set('music', 0)
  await check('no music', true)
  await p.evaluate(async () => {
    const url = performance.getEntriesByType('resource').find((x) => x.name.includes('/src/audio.ts'))?.name
    window.fx = await import(url || '/src/audio.ts')
    await fx.streetLine('I know your mother, you know.', 'Aunt June')
  })
  await check('June', false, 1850)
  await p.evaluate(() => fx.playLine('worried', 1, 0, true))
  await check('phone partner', false, 2130)
  await p.evaluate(() => fx.playLine('fine', 2, 0, false))
  await check('crew answer', false, 1950)
  const timings = await p.evaluate(async () => {
    const { phoneTrack, phoneScripts } = await import('/shared/voiceClips.ts')
    const { phoneRate, answers } = await import('/shared/dialogue.ts')
    const lengths = new Map()
    const over = []
    for (const line of phoneScripts) {
      const male =
        Object.values(answers).includes(line) || ['warn', 'wrong', 'stumble', 'mumble'].includes(line)
      const windowMs = ['thanks', 'looking', 'found'].includes(line)
        ? 3300
        : line === 'home'
          ? 1940
          : male && line !== 'warn'
            ? 2040
            : 1900
      for (let i = 0; i < 6; i++)
        for (let seed = 0; seed < 6; seed++) {
          const key = phoneTrack(line, i, seed)
          if (!lengths.has(key)) {
            const bytes = await (await fetch('/voices/' + key + '.mp3')).arrayBuffer()
            const sample = await ctx.decodeAudioData(bytes)
            const samples = sample.getChannelData(0)
            let end = samples.length - 1
            while (end > 0 && Math.abs(samples[end]) < 0.018) end--
            lengths.set(key, (end * 1000) / sample.sampleRate)
          }
          const ms = lengths.get(key) / phoneRate(line, i, seed, !male, male && line !== 'warn')
          if (ms > windowMs - 65) over.push([key, Math.round(ms), windowMs])
        }
    }
    return { over, count: lengths.size }
  })
  console.log('Call recordings checked at every pitch', timings.count)
  assert.deepEqual(timings.over, [])
  await set('voices', 0)
  await p.evaluate(() => fx.playLine('okay', 3, 4, true))
  await check('voice off', true)
  await set('music', 55)
  await p.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await p.waitForFunction(() => ctx.state === 'suspended')
  await p.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await p.waitForFunction(() => ctx.state === 'running')
  await check('after resume')
  if (await p.evaluate(() => !!window.rec)) {
    const audio = await p.evaluate(async () => {
      window.rec.stop()
      return window.capture
    })
    await writeFile('.tmp/music/review.webm', Buffer.from(audio, 'base64'))
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(errors, await p.evaluate(() => document.body.innerText.slice(0, 190)))
  await p.screenshot({ path: '.tmp/music/failed.jpg', quality: 85 }).catch(() => {})
  throw e
} finally {
  await browser.close()
}
