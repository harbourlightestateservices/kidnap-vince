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
async function install(route) {
  const assets = performance.getEntriesByType('resource')
  const lib = (file) => assets.find((a) => a.name.includes(file))?.name ?? file
  const { Controls } = await import(lib('/src/drive.ts'))
  const { Stage } = await import(lib('/src/stage.ts'))
  const { cityControls, routeWatch } = await import('/tests/city-controls.ts')
  const { WalkBack } = await import('/shared/walkBack.ts')
  const { rideOption } = await import('/shared/fleet.ts')
  const { pizzaRound, slicePrice } = await import('/shared/commerce.ts')
  const { active } = await import('/shared/data.ts')

  const walk = new WalkBack()
  let control,
    stage,
    watch,
    step = '',
    last = performance.now(),
    frames = 0,
    sent = 0,
    stalls = 0,
    seen = 0,
    skipped = 0,
    measured = -1,
    stamped = 0,
    lastSent = 0,
    maxWait = 0
  let lastClock = 0,
    rewind = 0
  const pursuit = [],
    heavy = []
  let mirror = 0,
    gap = 0
  const { Mirror } = await import(lib('/src/mirror.ts'))
  const rear = Mirror.prototype.draw
  Mirror.prototype.draw = function (...args) {
    const start = performance.now()
    const result = rear.apply(this, args)
    mirror += performance.now() - start
    return result
  }
  const previous = Controls.prototype.set,
    draw = Stage.prototype.draw
  Controls.prototype.set = function (state, id) {
    if (state?.world) seen++
    control = this
    return previous.call(this, state, id)
  }
  Stage.prototype.draw = function (ts) {
    stage = this
    const start = performance.now()
    mirror = 0
    const result = draw.call(this, ts)
    frames++
    const then = performance.now(),
      delta = then - last
    if (control?.state?.world && control.state.world.raid) {
      gap = Math.max(gap, Math.round(delta))
      if (delta > 375) {
        heavy.push([
          Math.round(control.clock()),
          Math.round(delta),
          Math.round(then - start),
          Math.round(mirror),
          control.state.world.step,
          control.state.world.zone,
        ])
      }
    }
    last = then
    return result
  }
  // Use the same send method, clock and input cadence as a held button.
  Controls.prototype.flush = function () {
    const s = this.state
    if (!this.active() || !s?.world) return
    const i = this.me,
      w = s.world,
      p = w.people[i],
      now = this.clock()
    if (w.raid && measured === s.epoch) rewind = Math.max(rewind, lastClock - now)
    lastClock = now
    let pad = cityControls({ s, now }, i, ++this.seq, route)
    if (
      (w.step === 'meet' || w.step === 'return') &&
      !w.chase &&
      !w.raid &&
      !w.incident &&
      p.seat < 0 &&
      !p.ring
    ) {
      const seat = rideOption(w, i)
      if (seat) pad = { seq: this.seq, go: 0, steer: 0, yaw: p.yaw, pitch: 0, use: seat.id }
    }
    if (
      w.step === 'return' &&
      !w.raid &&
      !w.incident &&
      p.kart < 0 &&
      p.seat < 0 &&
      !p.ring &&
      !p.phone?.talk &&
      !['text0', 'answer'].includes(pad.use)
    ) {
      if (!walk.running) walk.start(w, i)
      const u = { seq: this.seq, go: 0, steer: 0, yaw: p.yaw, pitch: p.pitch }
      walk.drive(w, i, u, now)
      if (walk.running) pad = u
    } else walk.cancel()
    if (i === 5 && w.chase && p.ring) pad.use = ''
    const offer = pizzaRound(s, i)
    if (
      offer &&
      !offer.bought &&
      s.sus >= 45 &&
      (s.players[i].cash ?? 0) >= slicePrice &&
      this.seq % 24 === i &&
      (!pad.use || pad.use === 'guide')
    )
      pad.use = offer.id
    watch = routeWatch(w, i, pad, now, watch)
    if (watch && now - watch.at > 24000) {
      console.log('Stall', JSON.stringify(watch))
      stalls++
      watch = undefined
      pad.use = 'reset'
      pad.hold = false
    }
    if (p.seat < 0 && p.kart < 0) {
      this.yaw = pad.yaw
      this.pitch = pad.pitch
    }
    if (!pad.use && (this.seq * 13 + i) % 71 === 0) {
      skipped++
      return
    }
    const wall = performance.now()
    if (lastSent && measured === s.epoch) maxWait = Math.max(maxWait, Math.round(wall - lastSent))
    lastSent = wall
    measured = s.epoch
    if (w.raid && (wall - stamped > 450 || pad.use?.startsWith('ring:'))) {
      stamped = wall
      const r = w.raid
      pursuit.push([
        Math.round(now),
        Math.round(wall),
        pad.use,
        Math.round(w.van.x),
        Math.round(w.van.z),
        Math.round(w.van.speed),
        r.pursuit?.gap[i],
        Math.round(r.exposure[i]),
        p.ring && [p.ring.turn, p.ring.hits, p.ring.misses, Math.round(p.ring.center - now)],
      ])
    }
    this.send('control', pad)
    sent++
  }

  const tiny = document.createElement('canvas')
  tiny.width = 24
  tiny.height = 17
  const ctx = tiny.getContext('2d', { willReadFrequently: true })
  const count = (canvas) => {
    if (!canvas?.width || !canvas?.height) return -1
    ctx.clearRect(0, 0, 24, 17)
    ctx.drawImage(canvas, 0, 0, 24, 17)
    return new Set(new Uint32Array(ctx.getImageData(0, 0, 24, 17).data.buffer)).size
  }
  const classes = new Set(),
    trace = []
  let choice = -1
  setInterval(() => {
    const s = control?.state
    if (!s) return
    const w = s.world
    step = s.phase === 'WORLD' ? w?.step : s.phase
    if (step === 'DRAFT' && choice !== s.epoch) {
      const pick = document.querySelector('.draft.myPick button[data-wear]:not([disabled])')
      if (pick) {
        pick.click()
        choice = s.epoch
      }
    }
    if (w && s.phase === 'WORLD') {
      const key = [w.step, w.stop, w.raid?.mode || '', w.raid?.pursuit?.kind || ''].join('/')
      if (!classes.has(key)) {
        classes.add(key)
        trace.push([Math.round(control.clock()), key, frames, sent])
      }
    }
  }, 130)
  window.reportCrew = () => {
    const s = control?.state
    const w = s?.world
    const i = control?.me,
      q = w?.people[i]
    const cam = stage?.cam
    const main = document.querySelector('#world')
    const overlay = document.querySelector('#festival canvas')
    const n = stage?.gl?.info?.render
    const now = control?.clock() ?? 0
    if (!s) return { step: 'Loading', done: [], reconnect: !!document.querySelector('#reconnect button') }
    return {
      step,
      me: document.getElementById('ui').dataset.me,
      now: Math.round(now),
      stop: w?.stop,
      done: w?.city?.done ?? [],
      raid: w?.raid?.mode ?? '',
      kind: w?.raid?.pursuit?.kind ?? '',
      incident: w?.incident?.kind ?? (w?.incident ? 'active' : ''),
      van: w?.van && [w.van.x, w.van.z, w.van.speed, w.van.yaw].map((v) => Math.round(v * 100) / 100),
      arrived: w?.hunt?.parked,
      left: Math.round((w?.limit - now) / 1000),
      active: i >= 0 && active(s.players[i]),
      score: s.players.map((a) => a.total),
      home: s.players.map((a) => a.passed),
      caught: s.players.map((a) => a.caught),
      seat: q?.seat,
      x: Math.round(q?.x ?? 0),
      z: Math.round(q?.z ?? 0),
      frames,
      sent,
      seen,
      skipped,
      stalls,
      age: Math.round(performance.now() - last),
      alive: !stage?.gl.getContext().isContextLost(),
      cam: cam?.position.toArray().map((x) => Math.round(x * 10) / 10),
      colors: count(main),
      overlay: count(overlay),
      calls: n?.calls,
      tri: n?.triangles,
      trace: trace.splice(0),
      pursuit: pursuit.splice(0),
      maxWait,
      rewind,
      heavy: heavy.splice(0),
      gap,
      title: document.querySelector('#task')?.textContent,
      notices: document.getElementById('notice')?.textContent?.slice(0, 50),
      recapped: !!document.querySelector('.recap'),
    }
  }
}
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
    if (/^(Stall|City warm-up|THREE.WebGLProgram|WebGL: INVALID)/.test(m.text()))
      console.log(i, m.text().slice(0, 300))
  })
  if (process.env.TRACE_GL === '1') {
    p.on('console', (m) => {
      if (m.text().startsWith('Budget:')) console.log(i, m.text())
    })
    await p.addInitScript(() => {
      const C = WebGL2RenderingContext.prototype,
        log = (...x) => console.debug('Budget:', Math.round(performance.now()), ...x)
      const tags = new WeakMap()
      const shader = C.shaderSource
      C.shaderSource = function (obj, source) {
        tags.set(obj, source.match(/#define SHADER_TYPE (\w+)/)?.[1] || '?')
        return shader.call(this, obj, source)
      }
      const attach = C.attachShader
      C.attachShader = function (program, shader) {
        tags.set(program, tags.get(shader))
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
        'texStorage2D',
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
          if (dt > 60) log(op, tags.get(args[0]), dt)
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
  await p.addInitScript(() => {
    localStorage.setItem('kvs.settings', JSON.stringify({ low: true, music: 0, voices: 0, effects: 0 }))
  })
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
        !r.alive || !r.cam?.every(Number.isFinite) || Math.max(r.colors, r.overlay) <= 7 || r.age > 9500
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
        )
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
            rows.every((x) => x.active && !x.caught.some(Boolean)),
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
  await writeFile(dir + '/run.json', JSON.stringify({ route, errors, log }))
  await browser.close()
}
