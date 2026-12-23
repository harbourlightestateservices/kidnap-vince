// Verify the actual view, timing and controls on either side of a search.
// Local only. Stage each contest with its regular practice entry, re-enable
// the ordinary street simulation, and interrupt it via the real raid code.
import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const base = new URL(process.env.BASE || 'http://127.0.0.1:4765/')
assert.equal(base.hostname, '127.0.0.1')
process.env.BASE = base.href
const browser = await launch()
const events = (process.env.ROUTE || '6,10,0,8,13,4,12,2,11,15,14').split(',').map(Number)
try {
  for (const size of process.argv.length > 2 ? process.argv.slice(2) : ['390x844', '1180x675']) {
    const { p, snap, errors, finish } = await solo(browser, size, { name: 'interrupt' })
    p.setDefaultTimeout(38000)
    try {
      await p.evaluate(async () => {
        const room = window.practiceRoom
        clearInterval(room.timer)
        const { Stage } = await import(
          performance.getEntriesByType('resource').find((a) => a.name.includes('/src/stage.ts')).name
        )
        const draw = Stage.prototype.draw
        Stage.prototype.draw = function (t) {
          window.rig = this
          const result = draw.call(this, t)
          window.renders = (window.renders || 0) + 1
          return result
        }
        const { startActivity } = await import('/src/quick-activity.ts')
        const { Game } = await import('/server/game.ts')
        window.nextEvent = (id) => {
          const g = (room.game = new Game(1717 + id))
          g.s.night = 11
          g.s.solo = true
          g.join('local', 'Harbour')
          g.advance(480)
          if (!startActivity(g, id)) throw Error('Unable to stage ' + id)
          g.street.practice = false
          g.s.practicing = false
          room.setPaused(true)
        }
        window.move = (ms) => {
          const g = room.game
          while (ms > 0) {
            const step = Math.min(ms, 40)
            g.advance(g.now + step)
            ms -= step
          }
          room.dirty = true
          room.tick()
        }
        window.measureView = () => {
          const g = room.game,
            w = g.street.w,
            v = w.people[0]
          const gl = window.rig.gl,
            cam = window.rig.first?.cam
          const colors = (canvas) => {
            if (!canvas?.width) return -1
            const mini = document.createElement('canvas')
            mini.width = 32
            mini.height = 19
            const ctx = mini.getContext('2d')
            ctx.drawImage(canvas, 0, 0, 32, 19)
            return new Set(new Uint32Array(ctx.getImageData(0, 0, 32, 19).data.buffer)).size
          }
          return {
            id: w.stop,
            step: w.step,
            phase: g.s.phase,
            view: document.body.classList.contains('playing-event'),
            raid: w.raid?.mode,
            kind: w.raid?.pursuit?.kind,
            clock: w.limit ? Math.round(w.limit - g.now) : 0,
            goal: w.goal ? Math.round(g.now - w.goal) : 0,
            kart: v.kart,
            carried: v.carry,
            inside: v.inside,
            time: w.festival?.elapsed,
            points: w.people.map((x) => x.score),
            cam: cam?.position.toArray().map((x) => +x.toFixed(1)),
            x: +v.x.toFixed(2),
            z: +v.z.toFixed(2),
            graphics: !gl.getContext().isContextLost(),
            main: colors(gl.domElement),
            secondary: colors(document.querySelector('#festival canvas')),
            age: window.renders,
            people: g.s.players.map((p) => p.caught),
          }
        }
      })
      const advance = async (ms, delay = 180) => {
        const initial = await p.evaluate((ms) => {
          window.move(ms)
          return window.renders || 0
        }, ms)
        await p.waitForFunction((n) => window.renders >= n + 3, initial)
        await p.waitForTimeout(delay)
        const data = await p.evaluate(() => window.measureView())
        assert.deepEqual(errors, [])
        assert(
          data.graphics && Math.max(data.main, data.secondary) > 8,
          'Blank event ' + JSON.stringify(data),
        )
        return data
      }
      for (const id of events) {
        await p.evaluate((id) => window.nextEvent(id), id)
        const before = await advance(id === 6 ? 15600 : id === 0 ? 10600 : 6040, 350)
        console.log(size, 'start', id, before.step, before.clock, before.time, before.inside, before.view)
        assert.equal(before.id, id)
        assert.equal(before.step, id === 0 ? 'race' : 'activity')
        if (id >= 10) assert(before.view && before.time > 0)
        await p.evaluate(() => window.practiceRoom.game.street.raid.begin())
        const raid = await advance(2100, 470)
        console.log(size, 'raid', id, raid.raid, raid.kind, raid.cam, raid.x, raid.z, raid.main)
        assert.equal(raid.step, 'squad')
        assert(!raid.view && raid.main > 15 && raid.cam.every(Number.isFinite))
        assert.equal(raid.time, before.time)
        if (id === 6) assert.equal(raid.kind, 'sea')
        await snap('search-' + id)
        await p.evaluate(() => window.practiceRoom.game.street.raid.finish())
        const back = await advance(1160, 520)
        await snap('back-' + id)
        assert.equal(back.step, before.step)
        assert.equal(back.view, before.view)
        assert.equal(back.id, id)
        assert.equal(back.kart, before.kart)
        assert.equal(back.inside, before.inside)
        assert.equal(back.time, before.time)
        assert(Math.abs(back.clock - before.clock) <= 1, 'Time changed ' + JSON.stringify([before, back]))
        assert.equal(back.raid, undefined)
        const running = await advance(450)
        if (id >= 10) assert(running.time > back.time, 'Competition stayed paused')
        else assert(running.clock < back.clock || running.goal > back.goal, 'Clock stayed paused')
        assert(running.age > back.age)
        console.log('PASS', size, id, back.step, back.clock, running.clock, back.main, back.secondary)
      }
    } catch (e) {
      await snap('problem')
      console.log(await p.evaluate(() => window.measureView?.()).catch(() => null))
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
