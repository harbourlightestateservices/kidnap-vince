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
      await click(b.tricks.find((q) => q.key === 'riding'))
      await snap('riding')
      await click(b.tricks.find((q) => q.key === 'lines'))
      await snap('lines')
      await click(b.tricks.find((q) => q.key === 'close'))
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
      // Two separate releases make a late flip. Link the landing through
      // a manual and pop a shuvit off the hip before releasing the tail.
      await spot(5)
      await drag(b.pad, 0, 0.65, 'Start')
      await step(520)
      await drag(b.pad, 0, 0.65, 'End')
      await step(205)
      await drag(b.pad, 0, 0, 'Start')
      await drag(b.pad, -0.6, -0.6, 'Move')
      await drag(b.pad, -0.6, -0.6, 'End')
      await step(180)
      rider = await read()
      assert(rider.air && rider.move === 'kick' && rider.began > rider.takeoff + 165, JSON.stringify(rider))
      await snap('late-flip')
      await step(610)
      assert.match((await read()).reason, /Late Kickflip/)
      const manual = { ...b.hold[1], r: 1 }
      if (touch) await drag(manual, 0, 0, 'Start', 2)
      else await p.keyboard.down('m')
      await step(490)
      assert((await read()).manual)
      await snap('manual')
      await drag(b.pad, 0, 0, 'Start')
      await drag(b.pad, -0.72, 0, 'Move')
      await drag(b.pad, -0.72, 0, 'End')
      if (touch) await drag(manual, 0, 0, 'End', 2)
      else await p.keyboard.up('m')
      await step(870)
      rider = await read()
      assert.deepEqual(rider.combo, ['Late Kickflip', 'Manual', 'Pop shuvit'])
      assert.equal(rider.bails, 0)
      await snap('linked')
      // Turn across the bar while holding Grab and pushing forward.
      await spot(2)
      await drag(b.pad, 0, 0.65, 'Start')
      await step(900)
      await drag(b.pad, 0, 0.65, 'End')
      await step(530)
      if (touch) {
        await drag(b.steer, 0.72, -0.72, 'Start', 2)
        await drag(grab, 0, 0, 'Start')
      } else {
        await p.keyboard.down('w')
        await p.keyboard.down('d')
        await p.keyboard.down('e')
      }
      await p.waitForFunction(() => {
        const pad = window.practiceRoom.game.street.pads[0]
        return pad.hold && pad.steer > 0.8 && pad.go > 0.8
      })
      await step(260)
      assert.equal((await read()).style, 'Noseslide')
      if (touch) {
        await drag(grab, 0, 0, 'End')
        await drag(b.steer, 0.72, -0.72, 'End', 2)
      } else {
        await p.keyboard.up('e')
        await p.keyboard.up('w')
        await p.keyboard.up('d')
      }
      await held(false)
      await p.waitForFunction(() => {
        const pad = window.practiceRoom.game.street.pads[0]
        return Math.abs(pad.go) < 0.05 && Math.abs(pad.steer) < 0.05
      })
      await step(200)
      await snap('noseslide')
      await step(290)
      // The bar can be caught to either side of centre. Countersteer
      // against the balance dot using the same controls as a real rider.
      const balance = (await read()).balance
      const correction = Math.min(250, Math.round(Math.abs(balance) * 720))
      if (correction > 10) {
        const left = balance > 0
        if (touch) await drag(b.steer, left ? -0.88 : 0.88, 0, 'Start', 2)
        else await p.keyboard.down(left ? 'a' : 'd')
        await p.waitForFunction(
          (left) => window.practiceRoom.game.street.pads[0].steer * (left ? -1 : 1) > 0.9,
          left,
        )
        await step(correction)
        if (touch) await drag(b.steer, left ? -0.88 : 0.88, 0, 'End', 2)
        else await p.keyboard.up(left ? 'a' : 'd')
        await p.waitForFunction(() => Math.abs(window.practiceRoom.game.street.pads[0].steer) < 0.05)
      }
      await step(correction > 10 ? 250 - correction : 250)
      await snap('pop-out')
      await drag(b.pad, 0, 0, 'Start')
      await drag(b.pad, 0.61, -0.62, 'Move')
      await drag(b.pad, 0.61, -0.62, 'End')
      await step(870)
      rider = await read()
      assert.equal(rider.bails, 0)
      assert.match(rider.reason, /Pop out/)
      assert(rider.streak >= 3)
      await snap('rail-link')
      await spot(3)
      if (touch) await drag(b.steer, 0, -0.86, 'Start', 2)
      else await p.keyboard.down('w')
      await p.waitForFunction(() => window.practiceRoom.game.street.pads[0].go > 0.8)
      await step(1570)
      await snap('drop')
      await step(1050)
      for (let j = 0; j < 8 && !(await read()).vert; j++) await step(78)
      assert((await read()).vert, 'push through the halfpipe to a wall launch')
      await snap('pipe')
      if (touch) await drag(b.steer, 0, -0.86, 'End', 2)
      else await p.keyboard.up('w')
      await p.waitForFunction(() => Math.abs(window.practiceRoom.game.street.pads[0].go) < 0.1)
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
      if (!touch) {
        await p.click('#festival [data-act=settings]')
        await p.click('[data-act=bindings]')
        for (const [action, key] of [
          ['KeyC', 'KeyL'],
          ['KeyE', 'KeyU'],
        ]) {
          await p.click('[data-bind=' + action + ']')
          await p.keyboard.press(key)
          assert.equal(await p.locator('[data-bind=' + action + '] kbd').textContent(), key.slice(3))
        }
        await p.click('[data-act=backSettings]')
        await p.click('.settings [data-act=close]')
        await step(80)
        assert.equal(await camera.getAttribute('aria-keyshortcuts'), 'L')
        assert.equal(await camera.locator('kbd').textContent(), 'L')
        await p.keyboard.press('l')
        await step(30)
        assert.equal(await camera.getAttribute('data-view'), 'first')
        await p.keyboard.press('l')
        await step(30)
        for (const [key, move] of [
          ['g', 'laser'],
          ['c', 'shove'],
          ['e', 'varial'],
        ]) {
          await spot(1)
          await p.keyboard.down('Space')
          await step(410)
          await p.keyboard.press(key)
          await p.keyboard.up('Space')
          await step(126)
          assert.equal((await read()).move, move, key + ' should fire ' + move)
          await step(1360)
        }
        await p.keyboard.press('h')
        await step(22)
        await snap('remapped-tricks')
        console.log('PASS remapped camera, shuvit, varial and laser flip')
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
