// Capture first draw costs in the real room, apart from the transit time.
import { solo, launch } from './solo-lab.mjs'
import { webkit } from 'playwright'
import assert from 'node:assert/strict'
const sizes = process.argv.slice(2).filter((a) => /^\d+x\d+$/.test(a))
const browser = process.argv.includes('--webkit') ? await webkit.launch({ headless: true }) : await launch()
try {
  for (const size of sizes.length ? sizes : ['390x844', '1366x768']) {
    const { p, snap, finish } = await solo(browser, size, {
      name: process.env.LABEL || 'casino-load',
      seed: 217,
    })
    try {
      await p.evaluate(async () => {
        const lib = (file) =>
          performance.getEntriesByType('resource').find((a) => a.name.includes(file))?.name || file
        const [{ Stage }, { Kit }, { PokerRoom }, { beginFestival }] = await Promise.all([
          import(lib('/src/stage.ts')),
          import(lib('/src/festival/poker-table.ts')),
          import(lib('/src/festival/poker-room.ts')),
          import('/server/festival/index.ts'),
        ])
        const street = practiceRoom.game.street,
          w = street.w
        window.times = []
        window.durations = []
        window.shown = 0
        let hot = false,
          measured = false
        function wrap(obj, key, label) {
          const previous = obj[key]
          obj[key] = function (...a) {
            if (!hot) return previous.apply(this, a)
            if (key === 'render' && window.inRoom) shown++
            if (key === 'draw') window.inRoom = true
            const start = performance.now()
            const result = previous.apply(this, a)
            if (key === 'draw') {
              window.inRoom = false
              window.drewTable = true
            }
            const elapsed = Math.round(performance.now() - start)
            if (elapsed >= 4) times.push([typeof label === 'string' ? label : label(a), elapsed])
            return result
          }
        }
        wrap(Kit.prototype, 'paint', (args) => 'paint ' + args[0] + 'x' + args[1])
        wrap(PokerRoom.prototype, 'draw', 'room')
        const original = Stage.prototype.draw
        Stage.prototype.draw = function (...args) {
          if (!measured) {
            wrap(this.gl, 'render', 'render')
            wrap(this.gl, 'compile', 'compile')
            const context = this.gl.getContext()
            for (const op of [
              'getProgramInfoLog',
              'getProgramParameter',
              'getActiveUniform',
              'getActiveAttrib',
              'getShaderParameter',
              'bufferData',
              'texImage2D',
              'texSubImage2D',
              'drawElements',
              'linkProgram',
              'finish',
              'clear',
            ]) {
              wrap(context, op, op)
            }
            measured = true
          }
          const start = performance.now()
          const r = original.apply(this, args)
          if (w.festival?.kind === 'poker') {
            durations.push(Math.round(performance.now() - start))
            if (shown >= 10) hot = false
          }
          return r
        }
        window.startTable = () => {
          delete w.hunt
          delete w.chase
          w.stop = w.trip = 10
          w.join = true
          w.people.forEach((q) => {
            q.seat = q.kart = q.carry = q.held = -1
            q.inside = true
            q.stamp = 0
          })
          practiceRoom.game.s.sus = 0
          if (!beginFestival(street)) throw Error('no poker table')
          hot = true
        }
      })
      await p.waitForTimeout(1050)
      const profiler = process.argv.includes('--profile') ? await p.context().newCDPSession(p) : null
      if (profiler) {
        await profiler.send('Profiler.enable')
        await profiler.send('Profiler.start')
      }
      await p.evaluate(() => startTable())
      await p.waitForFunction(() => window.drewTable)
      await snap('countdown')
      await p.waitForFunction(() => durations.length >= 6 && shown >= 10)
      if (profiler) {
        const { profile } = await profiler.send('Profiler.stop')
        const frames = new Map(profile.nodes.map((n) => [n.id, n.callFrame]))
        const sampled = new Map()
        for (let i = 0; i < profile.samples.length; i++) {
          const f = frames.get(profile.samples[i])
          const key = f.functionName + ' ' + f.url.split('/').at(-1).split('?')[0] + ':' + (f.lineNumber + 1)
          sampled.set(key, (sampled.get(key) ?? 0) + Math.round(profile.timeDeltas[i] / 1000))
        }
        console.log(JSON.stringify([...sampled.entries()].sort((a, b) => b[1] - a[1]).slice(0, 13)))
        await profiler.detach()
      }
      const report = await p.evaluate(() => ({
        times,
        draw: durations.slice(0, 6),
        longest: Math.max(...durations),
        shown,
      }))
      console.log(size, JSON.stringify(report))
      assert(report.draw.length === 6)
      await p.waitForSelector('#festival aside', { state: 'hidden' })
      await snap('table')
      if (process.env.DRAW_BUDGET_MS)
        assert(report.longest < Number(process.env.DRAW_BUDGET_MS), 'cold frame ' + report.longest)
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
