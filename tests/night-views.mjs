// Run one or two real frontends in a six-human loopback match. The other
// participants use independent network transports without six simultaneous
// GPU workloads. The room never sees this observer, only ordinary clients.
import { install } from './crew-pilot.mjs'
import { launch } from './solo-lab.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { names } from '../shared/data.ts'

export async function launchViews(base, seats, route) {
  if (!seats.length) return
  assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname))
  assert(seats.length <= 2 && seats.every((i) => i > 0 && i < 6 && Number.isInteger(i)))
  const tag = process.env.LABEL || 'mixed-crew'
  assert(/^[a-z0-9-]+$/.test(tag))
  const dir = '.tmp/' + tag
  await mkdir(dir, { recursive: true })
  const browser = await launch()
  const views = [],
    faults = []
  async function enter(i, code) {
    const [width, height] = (
      seats.indexOf(i) === 0 ? process.env.SIZE || '390x844' : process.env.SECOND || '1280x740'
    )
      .split('x')
      .map(Number)
    const touch = width < 1000
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    const hit = (sel) => (touch ? p.tap(sel) : p.click(sel))
    p.setDefaultTimeout(64000)
    p.on('pageerror', (e) => {
      if (!e.stack?.includes('/@vite/client')) faults.push([i, e.message])
    })
    p.on('crash', () => faults.push([i, 'page crashed']))
    p.on('console', (m) => {
      if (m.text().startsWith('First city') || m.text().includes('Shader Error'))
        console.log(i, m.text().slice(0, 240))
    })
    await p.addInitScript((i) => {
      performance.setResourceTimingBufferSize(3000)
      window.asyncRead = true
      window.imageSlot = i
      localStorage.setItem('kvs.settings', JSON.stringify({ low: true, muted: true }))
    }, i)
    await p.goto(base + '/?seed=217&room=' + code, { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.dataset.models === '6')
    await p.evaluate(install, route)
    assert.equal(await p.inputValue('#joincode'), code)
    await p.fill('#nick', 'Crew ' + i)
    await hit('[data-act=enter]')
    await p.waitForSelector('#roomcode')
    assert.equal(await p.textContent('#roomcode'), code)
    assert.equal(await p.getAttribute('#ui', 'data-me'), names[i])
    console.log('Joining browser', names[i], width, height)
    views.push({ p, i, hit, rows: [], marks: [], lastAlert: 0, busy: false })
  }
  async function sample(v, final = false) {
    if (v.busy) return
    v.busy = true
    try {
      const r = await v.p.evaluate(() => reportCrew())
      const key = [r.step, r.stop, r.kind || r.raid].join('/')
      if (r.step === 'Loading' || r.step === 'LOBBY') return
      if (key !== v.key) {
        v.key = key
        v.marks.push([key, r.frames, r.sent, r.cam])
        console.log('View', v.i, key, r.frames, r.sent, r.probes, r.colors, r.age, 'ms', r.firstSeatError)
      }
      const blank =
        !r.alive ||
        !r.cam?.every(Number.isFinite) ||
        r.age > 4500 ||
        r.pictureAge > 5000 ||
        Math.max(r.colors, r.overlay) <= 7
      if (!blank || !r.active || ['DRAFT', 'RECAP', 'WEDDING', 'MORNING'].includes(r.step)) v.lastAlert = 0
      else if (!v.lastAlert) v.lastAlert = Date.now()
      else if (Date.now() - v.lastAlert > 9000)
        throw Error('No moving picture: ' + key + ' ' + r.colors + ' ' + r.age)
      if (r.firstSeatError != null) assert(r.firstSeatError < 0.001)
      if (final || r.step === 'house' || r.step === 'activity' || r.raid || r.step === 'race') {
        if (!v.saved) v.saved = new Set()
        if (process.env.NO_SHOTS !== '1' && !v.saved.has(key)) {
          v.saved.add(key)
          await v.p.screenshot({
            path: dir + '/' + v.i + '-' + key.replaceAll('/', '-') + '.jpg',
            quality: 88,
          })
        }
      }
      const { scenes, ...other } = r
      v.rows.push(other)
      v.last = r
    } catch (e) {
      faults.push([v.i, e.message])
    } finally {
      v.busy = false
    }
  }
  let lastAt = 0
  return {
    enter,
    async ready() {
      for (const { p, hit } of views) {
        await p.waitForSelector('#quickride')
        await hit('[data-act=ready]')
      }
    },
    check() {
      assert.deepEqual(faults, [])
      if (Date.now() - lastAt < 1900) return
      lastAt = Date.now()
      for (const v of views) void sample(v)
    },
    async finish(s) {
      for (const v of views) {
        await v.p.waitForSelector('.recap')
        while (v.busy) await wait(100)
        await sample(v, true)
        assert.deepEqual(faults, [])
        const r = v.last
        assert(r.recapped && r.me === names[v.i])
        assert(r.frames > 100 && r.seen > 100 && r.sent > 100 && r.probes > 10)
        assert.deepEqual(
          r.score,
          s.players.map((q) => q.total),
        )
        assert.deepEqual(
          r.caught,
          s.players.map((q) => q.caught),
        )
        assert.deepEqual(r.done, s.world.city.done)
        assert.deepEqual(
          r.home,
          s.players.map((q) => q.passed),
        )
        console.log('Browser agreed', names[v.i], r.frames, r.seen, r.sent, r.probes, r.maxWait)
        console.log('Scene timing', JSON.stringify(r.scenes))
      }
    },
    async close() {
      for (const v of views)
        await writeFile(
          dir + '/views-' + v.i + '.json',
          JSON.stringify({ marks: v.marks, frames: v.rows, scenes: v.last?.scenes, faults }),
        )
      await browser.close()
    },
  }
}
