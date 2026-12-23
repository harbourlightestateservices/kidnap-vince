// Exercise the actual shipped site in a fresh profile. Solo mode only. No
// debug getter, time scaling, model stubs or changes to the device settings.
import { launch } from './solo-lab.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await launch()
const base = process.env.BASE || 'http://127.0.0.1:4792/'
const sizes = process.argv.slice(2)
if (!sizes.length) sizes.push('390x844', '1360x820')
const label = process.env.LABEL || 'release'
assert(/^[a-z0-9-]+$/.test(label))
const dir = '.tmp/perf-' + label
await mkdir(dir, { recursive: true })
try {
  for (const size of sizes) {
    const [width, height] = size.split('x').map(Number)
    const touch = width < 1000,
      errors = []
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    const click = (s) => (touch ? p.tap(s) : p.click(s))
    p.setDefaultTimeout(65000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (msg) => {
      if (/Shader Error|GL_INVALID|context lost/i.test(msg.text())) errors.push(msg.text().slice(0, 120))
    })
    await p.addInitScript(() => {
      performance.setResourceTimingBufferSize(3500)
      const data = (window.rendered = { ticks: [], draws: [], blocks: [], gpu: 0 })
      let priorFrame = 0,
        clock = 0
      const tick = () => {
        clock++
        data.ticks.push(performance.now())
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
        new PerformanceObserver((entries) => {
          for (const e of entries.getEntries()) data.blocks.push([e.startTime, e.duration])
        }).observe({ type: 'longtask' })
      // One mark per painted world frame, even if a rear mirror is drawn too.
      const targets = new WeakMap()
      const bind = WebGL2RenderingContext.prototype.bindFramebuffer
      WebGL2RenderingContext.prototype.bindFramebuffer = function (target, dest) {
        if (target !== this.READ_FRAMEBUFFER) targets.set(this, dest)
        return bind.call(this, target, dest)
      }
      const clear = WebGL2RenderingContext.prototype.clear
      WebGL2RenderingContext.prototype.clear = function (...args) {
        const out = clear.apply(this, args)
        if (this.canvas.id === 'world' && priorFrame !== clock && !targets.get(this)) {
          priorFrame = clock
          const at = performance.now()
          data.draws.push(at)
          if (!data.street && document.querySelector('#fp #checkin')) {
            data.street = at
            const gl = this
            // Place a nonblocking fence after the city draw. No readback or synchronous wait.
            queueMicrotask(() => {
              const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
              const poll = () => {
                const status = gl.clientWaitSync(fence, 0, 0)
                if (status === gl.TIMEOUT_EXPIRED) requestAnimationFrame(poll)
                else {
                  data.gpu = status === gl.WAIT_FAILED ? -1 : performance.now()
                  gl.deleteSync(fence)
                }
              }
              requestAnimationFrame(poll)
            })
          }
        }
        return out
      }
      addEventListener(
        'click',
        (e) => {
          if (e.target.closest?.('[data-act=start]')) data.start = performance.now()
        },
        true,
      )
      addEventListener(
        'pointerdown',
        (e) => {
          if (e.target.closest?.('[data-role=KeyW]')) data.gas = performance.now()
        },
        true,
      )
      addEventListener(
        'keydown',
        (e) => {
          if (e.code === 'KeyW') data.gas = performance.now()
        },
        true,
      )
    })
    await p.goto(base, { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.dataset.models === '6')
    await p.evaluate(() => (rendered.models = performance.now()))
    await click('[data-go=solo]')
    await p.fill('#nick', 'Ferry')
    await click('[data-act=enter]')
    await p.waitForSelector('#roomcode')
    await click('[data-act=quick]')
    await click('[data-act=ready]')
    await click('[data-act=start]')
    await p.waitForSelector('#fp #checkin')
    const touchDriver = touch ? await p.context().newCDPSession(p) : null
    if (touch) {
      const pts = []
      for (const [id, s] of ['[data-role=KeyW]', '#use'].entries()) {
        const r = await p.locator(s).boundingBox()
        assert(r && r.width && r.height)
        pts.push({ id, x: r.x + r.width / 2, y: r.y + r.height / 2 })
        await touchDriver.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts })
      }
    } else {
      await p.keyboard.down('w')
      await p.keyboard.down('e')
    }
    await p.waitForFunction(() => parseFloat(document.querySelector('#gauge')?.textContent || '0') > 4)
    await p.evaluate(() => (rendered.moved = performance.now()))
    await p.waitForTimeout(7100)
    if (touch) await touchDriver.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else {
      await p.keyboard.up('w')
      await p.keyboard.up('e')
    }
    const stats = await p.evaluate(() => {
      const d = rendered
      const summary = (arr) => {
        const times = arr.filter((t) => t > d.moved + 320),
          delta = times
            .slice(1)
            .map((x, i) => x - times[i])
            .sort((a, b) => a - b)
        return {
          count: times.length,
          rate: Math.round(((times.length - 1) * 1000) / (times.at(-1) - times[0])),
          p95: Math.round(delta[Math.floor(delta.length * 0.95)]),
          max: Math.round(delta.at(-1)),
          over250: delta.filter((t) => t > 250).length,
        }
      }
      return {
        modelsMs: Math.round(d.models),
        firstMs: Math.round(d.street - d.start),
        presentedMs: Math.round(d.gpu - d.start),
        goMs: Math.round(d.moved - d.gas),
        frames: summary(d.draws),
        ticks: summary(d.ticks),
        blockedMs: Math.max(0, ...d.blocks.filter(([a]) => a > d.moved).map((b) => b[1])),
        bytes: performance
          .getEntriesByType('resource')
          .filter((e) => /\.(glb|crew)$/.test(e.name))
          .reduce((n, e) => n + e.encodedBodySize, 0),
        canvas: [world.width, world.height],
        gauge: document.querySelector('#gauge')?.textContent,
      }
    })
    console.log(size, JSON.stringify(stats))
    await writeFile(
      dir + '/' + size + '.json',
      JSON.stringify({ stats, trace: await p.evaluate(() => rendered) }),
    )
    await p.screenshot({ path: dir + '/' + size + '.jpg', quality: 90 })
    assert.deepEqual(errors, [])
    assert(
      stats.firstMs >= 0 && stats.presentedMs >= stats.firstMs && stats.frames.count > 20 && stats.goMs > 0,
    )
    assert(stats.frames.max < 3000 && stats.ticks.max < 3000)
    await p.close()
  }
} finally {
  await browser.close()
}
