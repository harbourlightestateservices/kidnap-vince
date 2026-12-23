import { install } from './crew-pilot.mjs'
// The browser version of the shared-night scenario. Run against a loopback
// dev server at 1x, never against customer rooms. Each browser sees just its
// own room snapshots. The only automated part of play is the input device.
import { launch } from './solo-lab.mjs'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const origin = new URL(process.env.BASE || 'http://127.0.0.1:4760/').origin
assert.equal(new URL(origin).hostname, '127.0.0.1')
const number = +(process.env.NIGHT || 3)
assert([3, 6, 11].includes(number))
const chaseOnly = process.env.PURSUIT === '1'
const sweeps = chaseOnly && process.env.SWEEPS === '1'
const route = (process.env.ITINERARY || '6,10,0,8,13,4,12,2,11,15,14').split(',').map(Number).slice(0, number)
assert.equal(new Set(route).size, number)
const label = process.env.LABEL || 'crew-night'
assert(/^[a-z0-9-]+$/.test(label))
const dir = '.tmp/' + label
await mkdir(dir, { recursive: true })
const browser = await launch()
// When the host itself is overloaded, distinguish it from an isolated tab stall.
let hostLast = performance.now()
const heartbeat=setInterval(()=>{
  const t=performance.now()
  if(t-hostLast>500) console.log('Runner pause',Math.round(t-hostLast))
  hostLast=t
},100)
heartbeat.unref()
const names = ['Brandon', 'Dominic', 'Brody', 'Cameron', 'Grant', 'Vince']
const sizes = [
  [900, 540],
  [360, 740],
  [740, 360],
  [800, 510],
  [375, 667],
  [390, 844],
]
const pages = [],
  errors = [],
  log = []
const seed = Number(process.env.SEED || 217)
let code = ''
const click = (i, selector) => ([0, 3].includes(i) ? pages[i].click(selector) : pages[i].tap(selector))
const snap = async (i, key) =>
  pages[i].screenshot({ path: dir + '/' + key + '-' + i + '.jpg', quality: 86, timeout: 30000 })
async function enter(i) {
  const [width, height] = sizes[i],
    mobile = ![0, 3].includes(i)
  const p = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
  pages.push(p)
  p.setDefaultTimeout(90000)
  p.on('pageerror', (e) => {
    if (!e.stack?.includes('/@vite/client')) errors.push([i, e.stack?.slice(0, 365) ?? e.message])
  })
  p.on('crash', () => errors.push([i, 'Page crashed']))
  p.on('console', (m) => {
    if (/^(THREE.WebGLProgram: Shader Error|WebGL: INVALID)/.test(m.text())) errors.push([i,m.text().slice(0,250)])
    if (/^(Stall|Input pause|First city|City warm-up|THREE.WebGLProgram|WebGL: INVALID)/.test(m.text()))
      console.log(i, m.text().slice(0, 300))
  })
  if (process.env.TRACE_CITY === '1') {
    p.on('console',m=>{ if(m.text().startsWith('Budget:')) console.log(i,m.text()) })
    await p.addInitScript(()=>{ window.cityProfiler=true })
  }
  if (process.env.TRACE_GL === '1') {
    p.on('console', (m) => {
      if (m.text().startsWith('Budget:')) console.log(i, m.text())
    })
    await p.addInitScript(() => {
      window.glProfiler=true
      const C = WebGL2RenderingContext.prototype,
        log = (...x) => console.debug('Budget:', Math.round(performance.now()), ...x)
      const tags = new WeakMap()
      const shader = C.shaderSource
      C.shaderSource = function (obj, source) {
        const type = source.match(/#define SHADER_TYPE (\w+)/)?.[1] || '?'
        const variant = [...source.matchAll(/^#define (USE_\w+|DOUBLE_SIDED|FLAT_SHADED|OPAQUE)\b/gm)]
          .map(m=>m[1].replace('USE_','')).join('.')
        tags.set(obj, type + '/' + variant + '/' + source.length)
        if (!window.extLogged) {
          log('Parallel compile', !!this.getExtension('KHR_parallel_shader_compile'))
          window.extLogged = true
        }
        return shader.call(this, obj, source)
      }
      const attach = C.attachShader
      C.attachShader = function (program, shader) {
        tags.set(program, (tags.get(program) || '') + tags.get(shader) + ' ')
        return attach.call(this, program, shader)
      }
      for (const op of [
        'compileShader',
        'createShader',
        'createProgram',
        'linkProgram',
        'getProgramParameter',
        'getActiveUniform',
        'getUniformLocation',
        'getActiveAttrib',
        'useProgram',
        'texImage2D',
        'texSubImage2D',
        'getParameter',
        'getExtension',
        'getActiveUniforms',
        'drawElementsInstanced',
        'drawArraysInstanced',
        'getAttribLocation',
        'shaderSource',
        'uniformMatrix4fv',
        'texStorage2D',
        'copyTexSubImage2D',
        'copyTexImage2D',
        'pixelStorei',
        'generateMipmap',
        'clear',
        'clearColor',
        'viewport',
        'scissor',
        'bindFramebuffer',
        'bindBuffer',
        'drawElements',
        'drawArrays',
        'readPixels',
        'bufferData',
        'getShaderParameter',
        'getProgramInfoLog',
        'checkFramebufferStatus',
        'flush',
        'finish',
        'getError',
      ]) {
        const method = C[op]
        C[op] = function (...args) {
          const start = performance.now()
          const r = method.apply(this, args)
          const dt = Math.round(performance.now() - start)
          if (dt > 60) log(op, op==='getParameter'?args[0]:tags.get(args[0]), dt)
          return r
        }
      }
      for (const op of ['drawImage', 'getImageData']) {
        const cc = CanvasRenderingContext2D.prototype
        const fn = cc[op]
        cc[op] = function (...args) {
          const start = performance.now()
          const r = fn.apply(this, args)
          if (performance.now() - start > 75) log(op, Math.round(performance.now() - start))
          return r
        }
      }
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (e.duration > 230) log('task', Math.round(e.duration))
      }).observe({ type: 'longtask' })
    })
  }
  await p.addInitScript(([slot, asyncRead]) => {
    window.asyncRead = asyncRead
    if(slot>=0) window.imageSlot=slot
    localStorage.setItem('kvs.settings', JSON.stringify({ low: true, music: 0, voices: 0, effects: 0 }))
  },[process.env.STAGGER==='1' || process.env.ASYNC_SAMPLE==='1' ? i : -1, process.env.ASYNC_SAMPLE === '1'])
  await p.goto(origin + '/?seed=' + seed + (code ? '&room=' + code : ''), { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6')
  await p.evaluate(install, route)
  if (!i) await click(i, '[data-go=host]')
  else assert.equal(await p.inputValue('#joincode'), code)
  await p.fill('#nick', 'Tester ' + (i + 1))
  await click(i, '[data-act=enter]')
  await p.locator('#roomcode').waitFor()
  if (!i) code = await p.textContent('#roomcode')
  assert.equal(await p.textContent('#roomcode'), code)
  assert.equal(await p.getAttribute('#ui', 'data-me'), names[i])
  console.log('Joined', names[i], width, height)
}
try {
  for (let i = 0; i < (chaseOnly ? +(process.env.COPIES || 6) : 6); i++) await enter(i)
  const host = pages[0]
  await click(0, '[data-night="' + number + '"]')
  await click(0, '[data-act=quick]')
  await host.selectOption('#quickride', '0')
  await Promise.all(pages.map((p, i) => click(i, '[data-act=ready]')))
  if (chaseOnly) await delay(3600)
  await click(0, '[data-act=start]')
  await Promise.all(
    pages.map((p) =>
      p.waitForFunction(() => !!window.reportCrew().done && window.reportCrew().step !== 'LOBBY'),
    ),
  )
  console.log('All seats playing')
  const start = Date.now()
  let pursuitAt = 0
  const warnings = pages.map(() => ({ count: 0, from: 0 }))
  const visited = new Set()
  let prior = '',
    change = start,
    printed = 0,
    rotated = false,
    restored = false,
    disconnectedAt = 0,
    delayedAt = 0
  while (true) {
    const rows = await Promise.all(pages.map((p) => p.evaluate(() => window.reportCrew())))
    const first = rows[0],
      key = [first.step, first.stop, first.raid, first.kind, first.done.length].join('/')
    log.push(rows)
    if (key !== prior || Date.now() - printed > 20000) {
      console.log(
        Math.round((Date.now() - start) / 1000),
        key,
        rows.map((r) => r.frames),
        rows.map((r) => [r.colors, r.overlay].join('/')).join(' '),
        rows.map((r) => r.seat).join(','),
        first.x,
        first.z,
        first.title,
        'tick',
        Math.round(first.now / 1000),
        first.left,
        first.van,
        first.incident,
        'packets',
        first.seen,
        first.sent,
        first.notices,
      )
      if (key !== prior) change = Date.now()
      prior = key
      printed = Date.now()
    }
    assert.deepEqual(errors, [])
    const loading = rows.findIndex((r) => r.step === 'Loading')
    if (loading >= 0) {
      if (!disconnectedAt) disconnectedAt = Date.now()
      console.log('Waiting for connection', loading, rows[loading].reconnect)
      assert(Date.now() - disconnectedAt < 35000, 'Connection did not recover')
      await delay(1100)
      continue
    }
    disconnectedAt = 0
    const skew = Math.max(...rows.map((r) => r.now)) - Math.min(...rows.map((r) => r.now))
    if (skew > 1800) {
      if (!delayedAt) delayedAt = Date.now()
      console.log('Delayed scene', skew)
      assert(Date.now() - delayedAt < 13000, 'A browser is falling behind')
    } else delayedAt = 0
    assert.deepEqual(
      rows.map((r) => r.me),
      names.slice(0, pages.length),
    )
    for (const [i, r] of rows.entries()) {
      const problem =
        !r.alive || !r.cam?.every(Number.isFinite) || Math.max(r.colors, r.overlay) <= 7 || r.age > 9500 || r.pictureAge > 4000
      const w = warnings[i]
      if (!problem) {
        w.count = 0
        w.from = 0
      } else if (!w.count++) {
        w.from = Date.now()
        console.log('Picture check', i, r.step, r.colors, r.overlay, r.age)
      } else if (w.count > 3 && Date.now() - w.from > 14000)
        throw Error('No moving picture for ' + names[i] + ' at ' + key)
    }
    if (chaseOnly) {
      if (!pursuitAt && first.kind === 'road') pursuitAt = Date.now()
      const gap = rows.map((x) => x.gap)
      if (rows.some((x) => x.heavy.length))
        console.log('Slow frames', JSON.stringify(rows.map((x) => x.heavy)))
      const returned = rows.every((x) => (!x.raid && x.step === 'road') || x.step === 'RECAP')
      if (pursuitAt && Date.now() - pursuitAt > 11500 && (!sweeps || returned)) {
        console.log(
          'Pursuit entered, largest frame gaps',
          gap,
          'inputs',
          rows.map((x) => x.maxWait),
          'slowest test read (ms)', Math.max(...log.flat().map(r=>r.readback||0)),
        )
        console.log('First ride position error (metres)', rows.map(r=>r.firstSeatError))
        assert(rows.every(r=>r.firstSeatError < .001), 'First frame should start in the actual van')
        assert(rows.every(r=>r.hall === 0), 'A cold start 700 m from the hall must not construct its indoor karts')
        if (process.env.ASYNC_SAMPLE === '1') {
          console.log('Completed picture checks', rows.map(r => r.probes))
          assert(rows.every(r => r.probes >= 5 && r.pictureAge < 4000 && Math.max(r.colors,r.overlay)>7))
        }
        assert(
          rows.every((r) => r.gap < 2600 && r.maxWait < 2000),
          'Interrupted driver input',
        )
        assert(
          log.some((a) => a.some((r) => r.pursuit.some((x) => x[5] > 2))),
          'Driver unable to accelerate',
        )
        if (sweeps) {
          const taps = rows.map(
            (_, i) =>
              new Set(
                log
                  .flatMap((a) => a[i].pursuit || [])
                  .map((x) => x[2])
                  .filter((k) => k?.startsWith('ring:')),
              ).size,
          )
          console.log('SWAT sweeps', {
            taps,
            rewind: rows.map((x) => x.rewind),
            free: rows.map((x) => x.active),
          })
          assert(
            rows.every((x) => x.rewind === 0),
            'The ring jumped back in time',
          )
          assert(
            taps.every((n) => n >= 3),
            'A player could not attempt all three sweeps',
          )
          assert(
            // A one-browser profiling run still has five AI opponents. Only
            // the seats driving this timed input trace have guaranteed taps.
            rows.every((x) => x.active && !x.caught.slice(0, pages.length).some(Boolean)),
            'An escape failed during simultaneous checks',
          )
        }
        break
      }
      assert(Date.now() - start < 60000, 'Launch tests/chase-server.ts first')
      await delay(550)
      continue
    }
    if (process.env.SMOKE === '1' && rows.every((r) => r.seen >= 75 && r.sent >= 55 && r.frames >= 35)) {
      console.log(
        'Six active POVs verified',
        rows.map((r) => [r.step, r.sent, r.frames]),
      )
      break
    }
    if (rows.every((r) => r.recapped)) {
      for (const r of rows) {
        assert.deepEqual(r.done, route)
        assert.deepEqual(r.score, first.score)
        assert.deepEqual(r.caught, first.caught)
        assert.deepEqual(r.home, first.home)
        assert(r.seen > 100 && r.sent > 100 && r.frames > 100)
      }
      console.log(
        'Complete',
        JSON.stringify({
          events: first.done,
          scores: first.score,
          home: first.home,
          frames: rows.map((r) => r.frames),
          states: rows.map((r) => r.seen),
          inputs: rows.map((r) => r.sent),
          stalls: rows.map((r) => r.stalls),
          maxWait: rows.map((r) => r.maxWait),
        }),
      )
      await snap(1, 'finish')
      break
    }
    const sample =
      first.step === 'hunt' && Date.now() - start > 2100
        ? 'hunt'
        : first.step === 'meet'
          ? 'rendezvous'
          : first.raid
            ? 'raid-' + (first.kind || first.raid)
            : ['activity', 'race', 'house', 'places'].includes(first.step)
              ? first.step + '-' + first.stop
              : ''
    if (sample && !visited.has(sample)) {
      visited.add(sample)
      // Screenshot capture on a busy software GPU can pause every page.
      // Sample all six live canvases above, rotate the full-size keepsake.
      const index = first.raid ? 1 : (first.stop + visited.size) % pages.length
      if (process.env.NO_SHOTS !== '1') await snap(index, sample)
    }
    if (!rotated && first.step === 'activity') {
      rotated = true
      await pages[4].setViewportSize({ width: 667, height: 375 })
    }
    if (rotated && !restored && first.step === 'return') {
      restored = true
      await pages[4].setViewportSize({ width: 375, height: 667 })
    }
    assert(Date.now() - change < 245000, 'No progress at ' + key)
    assert(Date.now() - start < 70 * 60 * 1000, 'Maximum night duration')
    await delay(3300)
  }
} catch (e) {
  console.log('Errors', errors.slice(0, 6))
  await Promise.allSettled(pages.map((_, i) => snap(i, 'issue')))
  throw e
} finally {
  clearInterval(heartbeat)
  await writeFile(dir + '/run.json', JSON.stringify({ route, errors, log }))
  await browser.close()
}
