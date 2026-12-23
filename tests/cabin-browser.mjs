// Check the lens and the actual rendered car independent of each other.
import { solo, launch } from './solo-lab.mjs'
import { webkit } from 'playwright'
import assert from 'node:assert/strict'
const browser = process.argv.includes('--webkit') ? await webkit.launch({ headless: true }) : await launch()
const sizes = process.argv.slice(2).filter((t) => /^\d+x\d+$/.test(t))
try {
  for (const size of sizes.length ? sizes : ['390x844', '568x320', '1366x768']) {
    const { p, finish, snap } = await solo(browser, size, { name: 'cabin', seed: 217 })
    try {
      await p.evaluate(async () => {
        const lib = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/world.ts'))
        const { Simulator } = await import(lib?.name || '/src/world.ts')
        const frame = Simulator.prototype.frame
        window.probe = []
        Simulator.prototype.frame = function (s, c, ts) {
          const r = frame.call(this, s, c, ts)
          window.cameraControls = c
          const w = s.world,
            p = w.people[c.me]
          if (w.step === 'road' && p.seat >= 0 && !w.raid && !w.incident) {
            const delta = this.cam.rotation.y - this.vehicle.rotation.y + c.yaw
            probe.push({
              id: w.trip,
              seat: p.seat,
              gap: this.cam.position.distanceTo(this.position),
              rotation: Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))),
              user: c.yaw,
            })
          }
          return r
        }
      })
      await p.waitForFunction(() => !!window.cameraControls)
      await p.evaluate(async () => {
        const { atPlaza } = await import('/tests/plaza.ts')
        const t = window.practiceRoom.game.street,
          w = t.w
        atPlaza(t)
        t.party.end(true)
        w.people.forEach((q, i) => Object.assign(q, { seat: i, inside: false, stamp: 0 }))
        w.join = true
        t.convoy.start()
        t.step('road')
        w.stop = w.trip = 10
        w.city.pin = 10
        Object.assign(w.fleet[0], { x: 520, z: -34, speed: 9, yaw: Math.PI / 2 })
        t.syncSeats()
      })
      await p.waitForFunction(() => probe.length >= 2)
      await snap('arrival')
      await p.waitForFunction(() => probe.length >= 18)
      await p.evaluate(() => {
        const t = window.practiceRoom.game.street
        cameraControls.yaw = 0.36
        t.w.stop = t.w.trip = t.w.city.pin = 12
      })
      await p.waitForFunction(() => probe.filter((f) => f.id === 12).length >= 12)
      const traces = await p.evaluate(() => probe)
      const gap = Math.max(...traces.map((f) => f.gap)),
        rotation = Math.max(...traces.map((f) => f.rotation))
      const look = traces.find((f) => f.id === 12).user
      console.log(
        size,
        traces.length,
        'frames, max metres',
        gap,
        'yaw error',
        rotation,
        'custom aim after pin',
        look,
      )
      assert(gap < 0.04 && rotation < 0.025, 'A change of route left the camera outside the seat')
      assert(Math.abs(look - 0.36) < 0.04, 'A new GPS destination reset the driver’s look direction')
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
