import assert from 'node:assert/strict'
import { solo, launch } from './solo-lab.mjs'
const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['1360x810', '390x844', '844x390', '320x568']) {
    const { p, touch, errors, finish, tap, snap } = await solo(browser, size, {
      name: 'basin',
      seed: 659,
      length: 3,
    })
    try {
      await p.evaluate(async () => {
        const room = window.practiceRoom,
          g = room.game,
          t = g.street,
          w = t.w
        const { beginFestival } = await import('/server/festival/index.ts')
        delete w.hunt
        w.trip = w.stop = 15
        w.join = true
        w.people.forEach((q) => {
          q.seat = q.kart = q.carry = -1
          q.inside = true
          q.held = -1
          q.stamp = 0
        })
        beginFestival(t)
        // Keep opponents off the pedals while checking independent steering.
        w.people.slice(1).forEach((q) => {
          q.buzz = { units: 0, spores: 0, frozen: g.now + 15000 }
        })
        w.goal = g.now + 1300
        w.festival.elapsed = -1300
        const { BumperScene } = await import('/src/festival/bumper-scene.ts')
        const draw = BumperScene.prototype.render
        BumperScene.prototype.render = function (f, i) {
          draw.call(this, f, i)
          const pos = this.location(i)
          const camera = this.camera
          window.seat = {
            i,
            offset: Math.hypot(pos.x - camera.position.x, pos.z - camera.position.z),
            height: camera.position.y,
          }
        }
      })
      if (process.env.TRACE) {
        p.on('console', (m) => {
          if (m.text().startsWith('tst')) console.log(m.text())
        })
        await p.evaluate(() => {
          for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'pointermove'])
            document.addEventListener(
              k,
              (e) => console.log('tst', k, e.pointerId, e.clientX, e.clientY, e.target.tagName),
              true,
            )
        })
      }
      await p.waitForSelector('#festival canvas')
      await p.waitForSelector('#festival aside', { state: 'hidden' })
      await p.waitForFunction(() => window.seat?.i === 0)
      const state = () =>
        p.evaluate(() => {
          const t = window.practiceRoom.game.street,
            d = t.w.festival.data
          const { steer, go } = t.pads[0]
          return { ...d.cars[0], steer, go, seat: window.seat }
        })
      const bounds = await p.locator('#festival canvas').boundingBox()
      const { x: x0, y: y0, width: w, height: h } = bounds
      const initial = await state()
      assert.ok(initial.seat.offset < 0.3 && initial.seat.height > 1.2 && initial.seat.height < 1.7)
      await snap('starting')
      const l = await p.evaluate(
        async ({ w, h }) => (await import('/src/festival/bumper-scene.ts')).controls({ w, h }),
        { w, h },
      )
      const { stick: o, trigger: b, pedal: d } = l
      const finger = (id, x, y) => ({ id, x: x0 + x, y: y0 + y })
      const pad = finger(1, o.x + 0.72 * o.r, o.y)
      const gas = finger(2, d.x + d.bw * 1.56, d.y + d.bh * 0.5)
      const boost = finger(2, b.x, b.y)
      const rev = finger(2, d.x + d.bw * 0.45, d.y + d.bh * 0.5)
      const client = await p.context().newCDPSession(p)
      const send = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
      if (touch) {
        await send('touchStart', pad)
        await send('touchStart', pad, gas)
      } else {
        await p.keyboard.down('w')
        await p.keyboard.down('d')
      }
      await p.waitForFunction(() => {
        const { steer, go } = window.practiceRoom.game.street.pads[0]
        return steer > 0.8 && go > 0.9
      })
      await p.waitForTimeout(213)
      const moving = await state()
      assert.ok(Math.sin(moving.yaw - initial.yaw) > 0.11 && Math.hypot(moving.vx, moving.vz) > 1)
      await snap('turn')
      if (touch) await send('touchMove', pad, boost)
      else await p.keyboard.press('Space')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.festival.data.cars[0].ready > 0)
      if (touch) {
        await send('touchEnd', boost)
        await p.waitForFunction(() => window.practiceRoom.game.street.pads[0].go === 0)
        assert.ok((await state()).steer > 0.8)
        await send('touchStart', rev)
        if (process.env.TRACE) {
          await p.waitForTimeout(220)
          console.log(await state())
        }
        await p.waitForFunction(() => window.practiceRoom.game.street.pads[0].go === -1)
      }
      // A pack, modal or loss of focus must release input ownership. Simulate
      // the modal via the real keyboard shortcut with the pedals still held.
      await p.keyboard.press('i')
      await p.waitForSelector('#satchel')
      await p.waitForFunction(() => {
        const { steer, go } = window.practiceRoom.game.street.pads[0]
        return steer === 0 && go === 0
      })
      if (touch) await send('touchEnd')
      else {
        await p.keyboard.up('w')
        await p.keyboard.up('d')
      }
      await p.keyboard.press('i')
      await p.waitForSelector('#contents', { state: 'hidden' })
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        for (const q of w.people) q.hiddenUntil = g.now + 46000
        t.raid.begin()
      })
      await p.waitForSelector('#raid section')
      assert.equal(await p.locator('#festival').count(), 0)
      const paused = await p.evaluate(() => window.practiceRoom.game.street.w.festival.elapsed)
      await p.waitForTimeout(360)
      assert.equal(await p.evaluate(() => window.practiceRoom.game.street.w.festival.elapsed), paused)
      await p.evaluate(() => window.practiceRoom.game.street.raid.finish())
      await p.waitForSelector('#festival canvas')
      await p.waitForTimeout(258)
      assert.ok((await state()).seat.offset < 0.33)
      await snap('return')
      console.log('PASS', size)
    } catch (e) {
      console.error('FAIL', size, e.stack.slice(0, 470), errors)
      process.exitCode = 1
      await snap('failed')
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
