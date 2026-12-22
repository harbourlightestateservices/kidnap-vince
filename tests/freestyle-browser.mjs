// Exercise real flick, hold and keyboard bindings with controlled ticks.
// Only the entry position at each terrain feature is staged for this test.
import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
try {
  for (const size of (process.argv[2] || '1360x810,390x844,568x320').split(',')) {
    const { p, snap, finish, errors, touch } = await solo(browser, size, { name: 'snow', length: 6 })
    try {
      const cdp = touch ? await p.context().newCDPSession(p) : null
      for (const stop of [55, 56]) {
        await p.evaluate(async (stop) => {
          const room = window.practiceRoom,
            g = room.game,
            t = g.street,
            w = t.w
          clearInterval(room.timer)
          const { place } = await import('/shared/city.ts')
          const { layout } = await import('/src/festival/alpine-hud.ts')
          const { runAt, marker, parkFeature } = await import('/shared/festival/alpine-course.ts')
          t.side.leave(0, true)
          delete w.hunt
          delete w.chase
          t.practice = true
          w.join = true
          w.people.forEach((a, i) => Object.assign(a, { seat: i, stamp: 0, inside: false }))
          const q = place(stop)
          Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          t.side.open(0)
          t.side.control(0, 'visit:counter')
          t.side.control(0, 'visit:solo')
          const ev = t.side.rounds.get(w.city.guests[0].session)
          if (ev.kind !== 'alpine') throw Error(ev.kind)
          const p = ev.data.crew[0],
            r = runAt(stop)
          window.ramp = (feature) => {
            const id = Array.from({ length: r.count }, (_, i) => i).find((i) => parkFeature(r, i) === feature)
            const q = marker(r, ev.data.seed, id)
            delete p.set
            delete p.park
            delete p.queue
            delete p.load
            Object.assign(p, {
              s: q.s - 0.79 * r.pace,
              x: q.x,
              y: 0,
              vy: 0,
              vx: 0,
              next: id,
              speed: r.pace,
              jump: -5000,
              hit: -5000,
              moment: '',
              move: -5000,
            })
          }
          window.readPark = () => ({ p, t: ev.elapsed })
          window.layoutSnow = () => {
            const b = document.querySelector('#festival canvas').getBoundingClientRect()
            const f = {
              w: b.width,
              h: b.height,
              event: ev,
              touch: document.querySelector('#fp').classList.contains('touch'),
              me: 0,
            }
            return { ...layout(f).action, offset: b.y }
          }
          window.stepPark = async (ms) => {
            while (ms > 0) {
              const dt = Math.min(ms, 40)
              ms -= dt
              g.advance(g.now + dt)
            }
            room.last = performance.now()
            room.dirty = true
            room.tick()
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          }
          await window.stepPark(6420)
        }, stop)
        await p.waitForSelector('#festival canvas')
        const read = () => p.evaluate(() => window.readPark())
        const step = (ms) => p.evaluate((ms) => window.stepPark(ms), ms)
        const set = async (desc) => {
          await p.evaluate((a) => window.ramp(a), desc)
          await step(40)
        }
        const cam = p.locator('.sportCamera')
        const toggle = async () => {
          await cam.click()
          await step(10)
        }
        if ((await cam.getAttribute('data-view')) === 'first') await toggle()
        const b = await p.evaluate(() => window.layoutSnow())
        const drag = async (u, v, action) => {
          const x = b.x + b.r * u,
            y = b.y + b.offset + b.r * v
          if (cdp)
            await cdp.send('Input.dispatchTouchEvent', {
              type: 'touch' + action,
              touchPoints: action === 'End' ? [] : [{ x, y, id: 1 }],
            })
          else {
            await p.mouse.move(x, y)
            if (action === 'Start') await p.mouse.down()
            if (action === 'End') await p.mouse.up()
          }
        }
        const guide = async () => {
          if (touch) await p.touchscreen.tap(b.x, b.y + b.offset - b.r - 32)
          else await p.keyboard.press('h')
          await step(20)
        }
        if (!touch) {
          await p.keyboard.down('Space')
          await step(38)
          assert((await read()).p.load)
          await p.click('#festival [data-act=settings]')
          await p.waitForSelector('.settings')
          await step(0)
          await p.keyboard.up('Space')
          await p.click('.settings [data-act=close]')
          await step(20)
          await step(25)
          assert(!(await read()).p.load)
        }
        await guide()
        await snap(stop + '-guide')
        await guide()
        await set('big air')
        await drag(0, 0.68, 'Start')
        await step(504)
        await drag(-0.68, -0.66, 'Move')
        await step(48)
        await snap(stop + '-flick')
        await drag(-0.68, -0.66, 'End')
        await step(345)
        const q = await read()
        assert.deepEqual(q.p.set?.moves, ['kick'], JSON.stringify(q))
        assert(q.p.set.boost > 0.86)
        await snap(stop + '-grab')
        await step(286)
        if (touch) {
          await drag(0.02, 0, 'Start')
          await drag(0.73, 0.05, 'Move')
          await drag(0.73, 0.05, 'End')
        } else await p.keyboard.press('o')
        await step(161)
        const r = await read()
        assert.deepEqual(r.p.set.moves, ['kick', 'front'])
        await snap(stop + '-link')
        await step(Math.max(0, r.p.set.end - r.t + 86))
        const after = await read()
        assert.equal(after.p.set.slipped, false)
        assert.equal(after.p.moment, 'perfect')
        await snap(stop + '-land')
        await set('rail')
        await step(534)
        if (touch) {
          await drag(-0.78, 0, 'Start')
          await drag(-0.78, 0, 'End')
        } else await p.keyboard.press('l')
        await step(441)
        const slide = await read()
        assert(slide.p.set.slide)
        assert.deepEqual(slide.p.set.moves, ['shove'])
        await snap(stop + '-slide')
        await set('kicker')
        await drag(0, 0.74, 'Start')
        await step(456)
        await drag(-0.72, 0, 'Move')
        await drag(0, -0.72, 'Move')
        await drag(0, -0.72, 'End')
        await step(609)
        const flipped = await read()
        assert.deepEqual(flipped.p.set.moves, ['varial'])
        await snap(stop + '-flip')
        await toggle()
        await snap(stop + '-eyes')
        await step(1610)
        assert.equal((await read()).p.set.slipped, false)
        console.log(size, stop, 'flick, grab, boost, link, landing, rail press, flip, both views')
      }
    } catch (e) {
      console.log(errors, await p.evaluate(() => window.readPark?.()))
      await snap('oops')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
