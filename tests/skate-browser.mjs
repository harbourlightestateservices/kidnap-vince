// Freeze only the browser's wall clock. Issue real key and pointer events
// and advance the authoritative solo game a few ticks between inputs.
import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
try {
  for (const size of (process.argv[2] || '1360x810,390x844,568x320').split(',')) {
    const { p, snap, finish, errors, touch } = await solo(browser, size, { name: 'skate', length: 6 })
    try {
      await p.evaluate(async () => {
        const r = window.practiceRoom,
          g = r.game,
          t = g.street,
          w = t.w
        clearInterval(r.timer)
        const { place } = await import('/shared/city.ts')
        const { buttons, book } = await import('/src/festival/skate-book.ts')
        delete w.hunt
        delete w.chase
        t.practice = true
        w.join = true
        w.people.forEach((a, i) => Object.assign(a, { seat: i, stamp: 0, inside: false }))
        const q = place(63)
        Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        g.s.sus = 0
        t.side.open(0)
        t.side.control(0, 'visit:counter')
        t.side.control(0, 'visit:solo')
        const ev = t.side.rounds.get(w.city.guests[0].session)
        if (ev.kind !== 'skate') throw Error(ev.kind)
        window.skateRead = () => ev.data.riders[0]
        window.skateButtons = () => {
          const b = document.querySelector('#festival canvas').getBoundingClientRect()
          const f = {
            w: b.width,
            h: b.height,
            event: ev,
            touch: document.querySelector('#fp').classList.contains('touch'),
            me: 0,
          }
          return { ...buttons(f), map: book(f, 'map', false), tricks: book(f, 'book', false), offset: b.y }
        }
        window.skateStep = async (ms) => {
          while (ms > 0) {
            const dt = Math.min(40, ms)
            ms -= dt
            g.advance(g.now + dt)
          }
          r.last = performance.now()
          r.dirty = true
          r.tick()
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        }
        await window.skateStep(5120)
      })
      await p.waitForSelector('#festival canvas')
      const b = await p.evaluate(() => window.skateButtons())
      const step = (ms) => p.evaluate((ms) => window.skateStep(ms), ms)
      const read = () => p.evaluate(() => window.skateRead())
      const click = async (q) => {
        if (touch) await p.touchscreen.tap(q.x, q.y + b.offset)
        else await p.mouse.click(q.x, q.y + b.offset)
        await step(10)
      }
      const cdp = touch ? await p.context().newCDPSession(p) : null
      const points = new Map()
      const drag = async (q, u, v, action, id = 1) => {
        const x = q.x + q.r * u,
          y = q.y + q.r * v + b.offset
        if (cdp) {
          if (action === 'End') points.delete(id)
          else points.set(id, { x, y, id })
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touch' + action,
            touchPoints: [...points.values()],
          })
        } else {
          await p.mouse.move(x, y)
          if (action === 'Start') await p.mouse.down()
          if (action === 'End') await p.mouse.up()
        }
      }
      const book = () => click(b.top[0])
      const spot = async (n) => {
        await click(b.top[1])
        if (n === 1) await snap('spots')
        await click(b.map.find((b) => b.key === 'spot:' + n))
        assert.equal((await read()).reset, n)
      }
      // Menu interruption must never turn a key release into a pop.
      if (!touch) {
        await p.keyboard.down('m')
        await p.keyboard.down('Space')
        await step(86)
        const held = await read()
        assert(held.load && held.manual, JSON.stringify(held))
        await p.click('#festival [data-act=settings]')
        await p.waitForSelector('.settings')
        await step(0)
        await p.keyboard.up('m')
        await p.keyboard.up('Space')
        await p.click('.settings [data-act=close]')
        await step(35)
        await step(55)
        const paused = await read()
        assert(
          !paused.load && !paused.tail && !paused.manual && !paused.air && !paused.bails,
          JSON.stringify(paused),
        )
      }
      await snap('start')
      await book()
      await snap('tricks')
      await click(b.tricks[1])
      await snap('riding')
      await click(b.tricks[3])
      await spot(1)
      await drag(b.pad, 0, 0.65, 'Start')
      await step(862)
      await drag(b.pad, -0.61, -0.63, 'Move')
      await snap('flick')
      await drag(b.pad, -0.61, -0.63, 'End')
      await step(172)
      let rider = await read()
      assert(rider.air && rider.move === 'kick', JSON.stringify(rider))
      await snap('kickflip')
      await step(715)
      rider = await read()
      assert.equal(rider.bails, 0)
      assert(rider.points > 0)
      await snap('ledge')
      await step(1060)
      assert((await read()).points >= 250, JSON.stringify(await read()))
      if (touch) {
        await drag(b.steer, 0, -0.86, 'Start', 2)
        await step(176)
        await drag(b.pad, 0, 0.71, 'Start')
        await step(102)
        await drag(b.pad, 0.69, 0, 'Move')
        await drag(b.pad, 0.69, 0, 'End')
        await step(136)
        await drag(b.steer, 0, -0.8, 'End', 2)
        assert.equal((await read()).move, 'front')
      } else {
        await p.keyboard.down('w')
        await p.keyboard.down('Space')
        await step(226)
        await p.keyboard.press('k')
        await p.keyboard.up('Space')
        await step(138)
        assert.equal((await read()).move, 'heel')
        await p.keyboard.up('w')
      }
      await step(930)
      await spot(5)
      const camera = p.locator('.sportCamera')
      const switchView = async (view) => {
        if (touch) await camera.tap()
        else await p.keyboard.press('c')
        await step(20)
        assert.equal(await camera.getAttribute('data-view'), view)
      }
      await switchView('first')
      await drag(b.pad, 0, 0.66, 'Start')
      await step(550)
      await drag(b.pad, -0.62, -0.69, 'Move')
      await drag(b.pad, -0.62, -0.69, 'End')
      await step(184)
      await snap('eye-kick')
      const grab = { ...b.hold[0], r: 1 }
      // Hold is sampled on the next input frame. Let that packet arrive
      // before advancing hundreds of milliseconds of simulated game time.
      const held = (expected) =>
        p.waitForFunction((value) => !!window.practiceRoom.game.street.pads[0].hold === value, expected)
      if (touch) await drag(grab, 0, 0, 'Start')
      else await p.keyboard.down('e')
      await held(true)
      await step(371)
      rider = await read()
      assert(rider.air && rider.grab && rider.held > 115 && !rider.released, JSON.stringify(rider))
      await snap('eye-grab')
      if (touch) await drag(grab, 0, 0, 'End')
      else await p.keyboard.up('e')
      await held(false)
      await step(34)
      assert((await read()).released > 0)
      await step(381)
      rider = await read()
      assert.equal(rider.bails, 0)
      assert.match(rider.reason, /Clean catch/)
      await snap('clean-catch')
      await switchView('third')
      await spot(3)
      await step(2340)
      await snap('drop')
      for (let j = 0; j < 64 && !(await read()).vert; j++) await step(78)
      await snap('pipe')
      if (process.env.SKATE_GALLERY) {
        for (const [j, wait, age, key] of [
          [0, 2650, 312, 't'],
          [2, 825, 720, 'j'],
          [5, 1540, 190, 'l'],
          [8, 1310, 668, 'j'],
          [6, 1150, 340, 'g'],
          [9, 2210, 490, 'u'],
          [4, 1125, 280, 'j'],
        ]) {
          await spot(j)
          await p.keyboard.down('Space')
          await step(wait)
          await p.keyboard.press(key)
          await p.keyboard.up('Space')
          await step(age)
          await snap('line-' + j)
        }
      }
      console.log(size, 'Skate controls, menu, flips, ledge and camera', errors.length)
    } catch (e) {
      console.log(errors)
      await snap('oops')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
