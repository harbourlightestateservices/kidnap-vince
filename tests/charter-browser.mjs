import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const sizes = process.argv.slice(2)
const browser = await launch()
try {
  for (const size of sizes.length ? sizes : ['390x844', '1180x675']) {
    const { p, snap, finish, errors } = await solo(browser, size, { name: 'charter' })
    try {
      await p.evaluate(async () => {
        const room = window.practiceRoom
        clearInterval(room.timer)
        const { Stage } = await import(
          performance.getEntriesByType('resource').find((a) => a.name.includes('/src/stage.ts')).name
        )
        const draw = Stage.prototype.draw
        Stage.prototype.draw = function (now) {
          const value = draw.call(this, now)
          window.rig = this
          window.framesDrawn = (window.framesDrawn || 0) + 1
          return value
        }
        const { Game } = await import('/server/game.ts')
        const { startActivity } = await import('/src/quick-activity.ts')
        const { names } = await import('/shared/data.ts')
        const { station } = await import('/shared/sim.ts')
        window.freezeBoat = (seat, age) => {
          const g = (room.game = new Game(613))
          g.s.solo = true
          g.s.night = 11
          g.join('local', 'Captain')
          g.input('local', { type: 'claim', value: names[seat] })
          g.advance(600)
          if (!startActivity(g, 6) || g.seat('local').id !== names[seat])
            throw Error('No charter seat ' + seat)
          room.setPaused(true)
          const w = g.street.w,
            q = w.people[seat]
          if (age < 0) {
            const d = station(w, seat)
            Object.assign(q, { x: d.x, z: -19.89, inside: false, stamp: 0, yaw: Math.PI, pitch: -0.09 })
            w.goal = 0
          } else {
            for (let k = 0; k < 250 && !w.goal; k++) g.advance(g.now + 40)
            if (!w.goal) throw Error('Boarding incomplete')
            const target = w.goal + age
            while (g.now < target) g.advance(Math.min(target, g.now + 40))
            if (age >= 9000) {
              q.pitch = -0.33
              q.yaw = Math.PI
              g.street.outing.use(seat, 'cast')
              for (let n = 0; n < 38; ++n) g.advance(g.now + 40)
            }
          }
          room.dirty = true
          room.tick()
          return {
            rendered: window.framesDrawn || 0,
            step: w.step,
            held: q.carry,
            cast: q.tries,
            location: q.z,
          }
        }
      })
      for (const [id, seat, age] of [
        ['pier', 0, -1],
        ['rise', 0, 1850],
        ['out', 0, 4000],
        ['lower', 0, 6150],
        ...Array.from({ length: 6 }, (_, i) => ['cast-' + i, i, 9750]),
      ]) {
        const a = await p.evaluate(([i, t]) => window.freezeBoat(i, t), [seat, age])
        await p.waitForFunction((n) => window.framesDrawn >= n + 4, a.rendered)
        if (age >= 9000)
          await p.waitForFunction(
            (i) =>
              Math.abs(window.rig.first.cam.position.x - window.practiceRoom.game.street.w.people[i].x) <
              0.07,
            seat,
          )
        const scene = await p.evaluate(() => {
          const gl = window.rig.gl,
            cam = window.rig.first?.cam
          const c = document.createElement('canvas')
          c.width = 40
          c.height = 28
          const ctx = c.getContext('2d')
          ctx.drawImage(gl.domElement, 0, 0, 40, 28)
          return {
            camera: cam?.position.toArray(),
            alive: !gl.getContext().isContextLost(),
            colors: new Set(new Uint32Array(ctx.getImageData(0, 0, 40, 28).data.buffer)).size,
          }
        })
        await snap(id)
        assert.deepEqual(errors, [])
        assert(
          scene.camera?.every(Number.isFinite) && scene.alive && scene.colors > 30,
          JSON.stringify(scene),
        )
        if (age >= 9000) assert(a.held === 6 && a.cast === 1 && a.location > 65, JSON.stringify(a))
        if (age === 4000) assert(scene.camera[1] > 6, 'The camera did not clear the cabin')
        console.log(
          size,
          id,
          scene.colors,
          'colors',
          scene.camera.map((n) => Math.round(n * 10) / 10),
        )
      }
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
