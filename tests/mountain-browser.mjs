// Start just below each grade. Drive real browser controls and observe
// the actual camera as it climbs, crosses the pass, and comes back down.
import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
try {
  for (const size of (process.argv[2] ?? '1360x810,390x844').split(',')) {
    const { p, finish, snap, touch, errors } = await solo(browser, size, { name: 'summit' })
    const c = touch ? await p.context().newCDPSession(p) : null
    const drive = async (active) => {
      if (!c) return active ? p.keyboard.down('w') : p.keyboard.up('w')
      const r = await p.locator('#pedals [data-role=KeyW]').boundingBox()
      if (active) assert(r)
      await c.send('Input.dispatchTouchEvent', {
        type: active ? 'touchStart' : 'touchEnd',
        touchPoints: active ? [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }] : [],
      })
    }
    try {
      await p.evaluate(async () => {
        const { Mountain } = await import(
          performance.getEntriesByType('resource').find((r) => r.name.includes('/src/mountain.ts')).name
        )
        const { rise } = await import('/shared/blocks.ts')
        const old = Mountain.prototype.camera
        window.framesSeen = []
        Mountain.prototype.camera = function (cam, ...args) {
          const y = cam.position.y,
            z = cam.position.z
          old.call(this, cam, ...args)
          if (!args[0]) return
          window.framesSeen.push([
            Math.round(z),
            cam.position.y,
            rise(z),
            cam.position.y - y - rise(z),
            performance.now(),
          ])
        }
        const t = window.practiceRoom.game.street,
          w = t.w
        delete w.hunt
        delete w.chase
        w.join = true
        w.people.forEach((a, i) =>
          Object.assign(a, { seat: i, stamp: 0, inside: false, yaw: 0, pitch: -0.09 }),
        )
        t.s.sus = 0
        window.placeCar = (down) => {
          w.city.pin = down ? 55 : 58
          Object.assign(w.van, { x: 646, z: down ? -751 : -538, speed: 0, yaw: down ? Math.PI : 0 })
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          window.framesSeen = []
        }
        window.placeCar(false)
      })
      for (const down of [false, true]) {
        if (down) await p.evaluate(() => window.placeCar(true))
        await p.waitForTimeout(1000)
        await drive(true)
        for (const z of down ? [-707, -648, -579, -531] : [-577, -639, -711, -760]) {
          await p.waitForFunction(
            ([down, z]) => {
              const w = window.practiceRoom.game.street.w
              return down ? w.van.z >= z : w.van.z <= z
            },
            [down, z],
            { timeout: 18000 },
          )
          await snap((down ? 'down' : 'up') + -z)
        }
        await drive(false)
        const seen = await p.evaluate(() => window.framesSeen.slice(8))
        console.log(
          size,
          down ? 'descent' : 'ascent',
          seen.length,
          seen[0][1].toFixed(2),
          seen.at(-1)[1].toFixed(2),
        )
        assert(seen.length >= 40)
        assert(seen.every((a) => a.every(Number.isFinite) && Math.abs(a[3]) < 0.001))
        assert((seen.at(-1)[1] - seen[0][1]) * (down ? -1 : 1) > 51)
      }
      assert.deepEqual(errors, [])
    } catch (e) {
      console.log(
        await p.evaluate(() => {
          const w = window.practiceRoom.game.street.w
          return [w.step, w.van, w.raid?.mode, w.incident?.phase, window.framesSeen?.slice(-1)]
        }),
        errors.slice(-1),
      )
      await snap('failed')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
