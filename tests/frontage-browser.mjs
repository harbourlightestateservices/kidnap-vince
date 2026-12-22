// Run against Vite with BASE set to the local game URL.
// node tests/frontage-browser.mjs 1366x768 47,49,52,53,54,61,62 approach,night
import { launch, solo } from './solo-lab.mjs'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const size = process.argv[2] || '1152x648'
const ids = process.argv[3]?.split(',').map(Number) ?? Array.from({ length: 23 }, (_, i) => i + 47)
const views = (process.argv[4] || 'approach').split(',')
const path = '.tmp/frontages'
const browser = await launch()
try {
  const room = await solo(browser, size, { name: 'frontages', seed: 114 })
  const { p } = room
  try {
    await p.evaluate(async () => {
      const source = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/world.ts'))
      const { Simulator } = await import(source?.name ?? '/src/world.ts')
      const { place } = await import('/shared/city.ts')
      const live = Simulator.prototype.frame
      // Move just the POV over the local snapshot. This exercises streamed
      // districts, lighting, signs and landmarks with no production test seam.
      Simulator.prototype.frame = function (s, c, ts) {
        const r = window.visitLot
        if (!r) return live.call(this, s, c, ts)
        const { id, view } = r,
          q = place(id)
        const face = Math.sign(q.road - q.z)
        const narrow = innerWidth < innerHeight
        const offset = view === 'left' ? -19 : view === 'right' ? 19 : view === 'crew' ? -4.45 : 0
        const setback = view === 'door' ? -6.16 : view === 'pin' ? -0.5 : offset ? 1.29 : narrow ? 6.9 : 3.91
        const x = q.x + offset * face,
          z = q.road + setback * face
        const yaw = Math.atan2(q.x - x, z - q.z)
        const pitch = view === 'door' ? 0.21 : offset ? 0.079 : narrow ? 0.121 : 0.206
        const w = s.world,
          people = [...w.people]
        people[c.me] = { ...people[c.me], x, z, yaw, pitch, seat: -1, inside: false, kart: -1 }
        if (view === 'crew')
          for (const [j, k] of [1, 2, 3].entries()) {
            const a = people[k]
            people[k] = {
              ...a,
              x: q.x + (j - 1) * 1.262,
              z: q.z + face * (j % 2 ? 0.921 : 0.158),
              yaw,
              pitch: 0,
              seat: -1,
              inside: false,
              kart: -1,
            }
            if (!r.frames) this.people[k].position.set(people[k].x, 0.14, people[k].z)
          }
        const city = {
          ...w.city,
          pin: view === 'pin' ? id : 0,
          done: view === 'night' ? Array(11).fill(0) : [],
        }
        const world = { ...w, city, people, stop: 0, step: 'road', hunt: undefined, chase: undefined }
        const controls = Object.create(c)
        Object.assign(controls, { yaw, pitch })
        this.stage.reduced = true
        live.call(this, { ...s, world }, controls, ts)
        const gl = this.stage.gl
        window.renderedLot = {
          id,
          view,
          at: [this.cam.position.x, this.cam.position.z],
          target: [x, z],
          calls: gl.info.render.calls,
          tris: gl.info.render.triangles,
          textures: gl.info.memory.textures,
          height: this.cam.position.y,
          frames: ++r.frames,
        }
        window.lotCanvas = gl.domElement
      }
    })
    for (const view of views)
      for (const id of ids) {
        await p.evaluate((r) => (window.visitLot = r), { id, view, frames: 0 })
        await p.waitForFunction(
          () =>
            window.visitLot.frames > 6 &&
            Math.hypot(...window.renderedLot.at.map((v, i) => v - window.renderedLot.target[i])) < 0.05,
        )
        const [stats, pixels] = await p.evaluate(() => [
          window.renderedLot,
          window.lotCanvas.toDataURL('image/jpeg', 0.94),
        ])
        assert(stats.calls > 0 && stats.tris > 0)
        await writeFile(
          path + '/' + id + '-' + view + '-' + size + '.jpg',
          Buffer.from(pixels.split(',')[1], 'base64'),
        )
        console.log(id, view, stats.calls, 'draws', stats.tris, 'tris', stats.textures, 'textures')
      }
  } finally {
    await room.finish()
  }
} finally {
  await browser.close()
}
