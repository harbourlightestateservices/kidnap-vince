import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['1360x800', '390x844', '844x390']) {
    const { p, touch, tap, snap, finish, errors } = await solo(browser, size, { name: 'pursuit', seed: 981 })
    p.setDefaultTimeout(12000)
    try {
      // Sample the actual primary lens and sight line on every GPU render,
      // including the first frame of the chase and the return from a film.
      await p.evaluate(async () => {
        const source = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/world.ts'))
        const { Simulator } = await import(source?.name ?? '/src/world.ts')
        const frame = Simulator.prototype.frame
        Simulator.prototype.frame = function (s, c, ts) {
          window.realWorld = this
          return frame.call(this, s, c, ts)
        }
      })
      await p.waitForFunction(() => !!window.realWorld)
      const state = () =>
        p.evaluate(() => {
          const g = window.practiceRoom.game,
            t = g.street,
            w = t.w,
            r = w.raid,
            k = r?.pursuit
          const rig = window.realWorld,
            cam = rig.cam
          const v = k?.kind === 'sea' ? k.craft[0] : w.van
          return {
            id: rig.mode,
            step: w.step,
            height: cam.position.y,
            patrol: k?.police?.[0] && Math.hypot(cam.position.x - k.police[0].x, cam.position.z - k.police[0].z),
            r: Math.hypot(cam.position.x - v.x, cam.position.z - v.z),
            on: !!rig.people[0].visible,
            mirror: !!cam.getObjectByName('Cabin mirror')?.visible,
            still: !!r?.hiding?.[0],
            speed: v.speed,
            x: v.x,
            z: v.z,
            yaw: v.yaw,
            board: k?.boarded?.[0],
          }
        })
      await p.evaluate(() => {
        const r = window.practiceRoom,
          g = r.game,
          t = g.street,
          w = t.w
        delete w.hunt
        w.join = true
        w.people.forEach((p, i) => {
          p.seat = i
          p.inside = false
          p.stamp = 0
          p.held = -1
        })
        g.s.ride = w.ride = 0
        Object.assign(w.van, { x: 326, z: -146.48, speed: 0, yaw: Math.PI / 2 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        t.raid.begin()
      })
      await p.waitForFunction(() => document.querySelector('#fp.chaseFilm'))
      // The local clock caps long startup frames. Wait for the actual
      // cinematic cut, not wall time spent compiling the first city frame.
      await p.waitForFunction(() => {
        const t = window.practiceRoom.game.street
        const age = t.now - t.w.raid.started
        return age > 1650 && age < 4400 && document.querySelector('#fp.chaseFilm')
      })
      const film = await state()
      console.log('SWAT arrival', size, film)
      assert.ok(film.r > 4 && film.patrol < 16 && !film.mirror)
      await snap('arrival')
      await p.waitForFunction(() => document.querySelector('#fp.carChase:not(.chaseFilm)'))
      await p.waitForFunction(() => window.realWorld.cam.getObjectByName('Cabin mirror')?.visible)
      const cockpit = await state()
      console.log('Road', size, cockpit)
      await snap('road')
      assert.ok(!cockpit.on && cockpit.r < 3 && cockpit.mirror)
      const throttle = async (n) => {
        const pedal = await p.locator('#pedals [data-role=KeyW]').boundingBox()
        if (touch) {
          assert.ok(pedal)
          await p.mouse.move(pedal.x + 4, pedal.y + 5)
          await p.mouse.down()
        } else await p.keyboard.down('w')
        await p.waitForTimeout(n)
        if (touch) await p.mouse.up()
        else await p.keyboard.up('w')
      }
      await throttle(1020)
      assert.ok((await state()).speed > 1)
      await p.evaluate(() => window.practiceRoom.game.street.raid.finish())
      await p.waitForFunction(() => !window.practiceRoom.game.street.w.raid)
      await p.evaluate(async () => {
        const r = window.practiceRoom,
          g = r.game,
          t = g.street,
          w = t.w
        const { stopX } = await import('/shared/sim.ts')
        w.trip = w.stop = 6
        t.step('activity', 45000)
        w.goal = g.now - 9000
        w.people.forEach((q, i) =>
          Object.assign(q, {
            x: stopX(6) + (i - 2.5) * 0.93,
            z: 68.9,
            inside: true,
            carry: 6,
            seat: -1,
            pitch: -0.13,
            yaw: Math.PI,
            stamp: 0,
          }),
        )
        t.raid.begin()
      })
      await p.waitForFunction(() => window.practiceRoom.game.street.w.raid?.pursuit?.kind === 'sea')
      await p.waitForTimeout(540)
      await snap('launch')
      if (touch) await tap('#use')
      else await p.keyboard.press('e')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.raid?.pursuit?.boarded[0])
      await p.waitForTimeout(610)
      const mounted = await state()
      console.log('At sea', size, mounted)
      await snap('ski')
      assert.ok(mounted.board && !mounted.on && mounted.r < 0.85 && mounted.mirror)
      await throttle(2310)
      const after = await state()
      await snap('spray')
      console.log('Moving', size, after)
      assert.ok(after.r < 1.7 && Math.hypot(after.x - mounted.x, after.z - mounted.z) > 8)
      console.log('PASS', size)
    } catch (e) {
      console.error('FAIL', size, e.stack.slice(0, 750), errors)
      process.exitCode = 1
      await snap('failed')
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
