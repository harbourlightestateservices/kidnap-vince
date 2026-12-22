// Seed only the street locations. Accept and complete each job via the
// keyboard and touch controls, including the final search or delivery.
import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  for (const size of process.argv.slice(2)) {
    const { p, touch, tap, snap, finish } = await solo(b, size, { name: 'jobs', seed: 142 })
    try {
      p.setDefaultTimeout(6500)
      await p.evaluate(async () => {
        const src = performance.getEntriesByType('resource').find((x) => x.name.includes('/src/drive.ts'))
        const { Controls } = await import(src.name)
        const active = Controls.prototype.active
        Controls.prototype.active = function () {
          window.C = this
          return active.call(this)
        }
        const { place } = await import('/shared/city.ts')
        const { notes } = await import('/shared/commerce.ts')
        const { landmarks, inFront } = await import('/shared/hiding.ts')
        const { toward } = await import('/shared/sim.ts')
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w,
          c = w.city,
          a = g.s.players[0],
          r = w.people[0]
        delete w.hunt
        delete w.chase
        w.join = true
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        t.convoy.start()
        t.step('road')
        const walk = (q, yaw, pitch) => {
          Object.assign(r, q, { yaw, pitch, seat: -1, stamp: 0, flairUntil: 0, speed: 0 })
          Object.assign(window.C, { yaw, pitch })
          Object.assign(t.pads[0], { yaw, pitch })
        }
        const door = (k) => {
          const q = place(k)
          Object.assign(w.van, { x: q.x - 2, z: q.road + 2.51, yaw: Math.PI / 2, speed: 0 })
          t.syncSeats()
          c.pin = k
          w.message = ''
          t.s.sus = 9
          if (r.seat >= 0) t.leave(0)
          const d = Math.sign(q.road - q.z)
          walk({ x: q.x - 1, z: q.z + d * 3.34 }, d === 1 ? 0.19 : Math.PI - 0.19, -0.045)
        }
        window.office = {
          g,
          t,
          w,
          c,
          r,
          a,
          door,
          notes,
          bin() {
            const spot = landmarks().find((l) => l.x === c.job.target.x && l.z === c.job.target.z)
            if (!spot) throw Error('Missing bin')
            const entry = inFront(spot, 1.9)
            walk(entry, toward(entry, spot), -0.32)
          },
        }
      })
      await p.waitForFunction(() => window.C)
      const use = () => (touch ? tap('#use') : p.keyboard.press('e'))
      const select = (n) =>
        touch ? tap('#deskMenu button[data-buy]:nth-of-type(' + n + ')') : p.keyboard.press(String(n))
      const awaitDesk = async (mode) => {
        await p.waitForFunction((mode) => window.C.use === 'local:' + mode, mode)
        await p.waitForTimeout(320)
        await use()
        await p.waitForSelector('#streetDesk .countertop')
        await p.waitForTimeout(280)
      }
      for (const i of (process.env.JOBS ?? '0 1 2 3 4 5').split(' ').map(Number)) {
        const start = await p.evaluate((i) => {
          const { a, door } = office
          door(40 + i)
          if (i === 5) a.bag = [19]
          return a.cash
        }, i)
        await awaitDesk('job')
        await snap(i + '-brief')
        await select(1)
        await p.waitForFunction(() => office.c.job)
        await p.waitForSelector('#streetDesk', { state: 'detached' })
        await p.waitForTimeout(200)
        const info = await p.evaluate(() => {
          const { c, bin, door, notes } = office
          const j = c.job
          if (j.kind === 0) bin()
          else door(j.to)
          return {
            kind: j.kind,
            choices: j.kind === 1 ? [1 + (j.code % 3)] : j.kind === 4 ? notes(j.code) : [1],
          }
        })
        assert.equal(info.kind, i)
        if (i === 0) {
          await p.waitForSelector('#searchSpot:enabled')
          await p.waitForTimeout(480)
          await snap(i + '-finish')
          if (touch) await tap('#searchSpot')
          else await p.keyboard.press('r')
        } else {
          await awaitDesk('finish')
          await snap(i + '-finish')
          for (const k of info.choices) {
            await select(k)
            await p.waitForTimeout(320)
          }
        }
        await p.waitForFunction(() => !office.c.job)
        await p.waitForTimeout(200)
        await snap(i + '-pay')
        const after = await p.evaluate(() => office.a.cash)
        console.log(size, 'Job', i, 'earnings', after - start)
        assert.ok(after > start)
      }
    } catch (e) {
      await snap('failed')
      console.log(
        size,
        await p.evaluate(() => [window.C?.use, window.office?.c?.job, document.body.innerText.slice(-330)]),
      )
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await b.close()
}
