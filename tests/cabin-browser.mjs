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
        window.pursuitFrames = []
        Simulator.prototype.frame = function (s, c, ts) {
          const clock = c.clock()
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
          if (w.raid?.pursuit?.kind === 'road' && p.seat >= 0) {
            const car = w.fleet[0],
              eye = this.cam.position
            pursuitFrames.push({
              t: clock - w.raid.started,
              left: w.raid.searchAt - clock,
              gap: Math.hypot(eye.x - car.x, eye.z - car.z),
              y: eye.y,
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
        // Mark this as an active look. A touch view left idle for 800 ms
        // deliberately eases forward even if the GPS never changes.
        cameraControls.lookAt = performance.now()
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
      await p.evaluate(() => {
        const t = window.practiceRoom.game.street,
          w = t.w
        Object.assign(w.fleet[0], { x: 559, z: -43, speed: 9, yaw: -Math.PI / 2 })
        t.syncSeats()
        t.raid.begin()
      })
      await p.waitForFunction(() => pursuitFrames.at(-1)?.t >= 180)
      await snap('pullback')
      await p.waitForFunction(() => pursuitFrames.at(-1)?.t >= 2350)
      await snap('police')
      await p.waitForFunction(() => pursuitFrames.filter((v) => v.left < -130).length >= 4)
      await snap('cockpit')
      const film = await p.evaluate(() => pursuitFrames)
      const outside = film.filter((v) => v.left > 70 && (v.t < 1120 || v.t >= 4650))
      const back = film.filter((v) => v.left < -130)
      console.log(
        size,
        'exterior',
        outside.length,
        'min distance',
        Math.min(...outside.map((v) => v.gap)).toFixed(2),
        'return',
        back.length,
      )
      assert(outside.length > 3 && outside.every((v) => v.gap >= 4.5 && v.y >= 3))
      assert(back.length && back.every((v) => v.gap < 3 && v.y < 2.7), JSON.stringify(back.slice(0, 5)))
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
