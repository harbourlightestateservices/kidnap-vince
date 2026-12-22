import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const size of process.argv.slice(2)) {
    const { p, touch, tap, snap, errors, finish } = await solo(browser, size, { name: 'buskers' })
    try {
      p.setDefaultTimeout(6500)
      await p.evaluate(async () => {
        const m = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/drive.ts'))
        const { Controls } = await import(m?.name ?? '/src/drive.ts')
        const active = Controls.prototype.active
        Controls.prototype.active = function () {
          window.C = this
          return active.call(this)
        }
        window.artist = await import('/shared/streetActs.ts')
        window.city = await import('/shared/city.ts')
      })
      await p.waitForFunction(() => window.C)
      await p.evaluate(() => {
        const t = window.practiceRoom.game.street,
          w = t.w
        delete w.hunt
        w.join = true
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        Object.assign(w.van, { x: 886, z: -146.47, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        t.leave(0)
      })
      const press = async (k) =>
        touch ? tap('#deskMenu button[data-buy]:nth-of-type(' + k + ')') : p.keyboard.press(String(k))
      for (const id of (process.env.LOCALS ?? '0 1 2 3 4').split(' ').map(Number)) {
        const name = await p.evaluate((id) => {
          const g = window.practiceRoom.game,
            t = g.street,
            w = t.w,
            a = w.people[0]
          const q = window.artist.streetCorner(w, id)
          const dir = Math.sign(q.z - window.city.place(q.venue).road)
          const yaw = (dir === 1 ? Math.PI : 0) + 0.18
          const pitch = id === 3 ? -0.36 : -0.235
          const range = id === 3 ? 2.12 : innerWidth < innerHeight ? 1.82 : 1.67
          const x = q.x - range * Math.sin(yaw),
            z = q.z + range * Math.cos(yaw)
          Object.assign(a, { x, z, yaw, pitch, seat: -1, stamp: 0, inside: false, flair: '', flairUntil: 0 })
          Object.assign(window.C, { yaw, pitch })
          t.pads[0].yaw = yaw
          t.pads[0].pitch = pitch
          w.message = ''
          g.s.sus = 10
          w.city.pin = 0
          return window.artist.acts[id].name
        }, id)
        await p.waitForFunction(() => window.C.use === 'local:chat')
        await p.waitForTimeout(630)
        await snap(name)
        if (touch) await tap('#use')
        else await p.keyboard.press('e')
        await p.waitForSelector('#streetDesk .countertop')
        assert.equal(
          await p
            .locator('#deskTitle')
            .innerText()
            .then((t) => t.toLowerCase()),
          name.toLowerCase(),
        )
        await p.waitForTimeout(400)
        await snap(name + '-chat')
        await press(1)
        await p.waitForSelector('#streetDesk.perform')
        await p.waitForTimeout(780)
        await snap(name + '-act')
        await p.waitForSelector('button[data-buy^="social:play0"]:enabled')
        const start = await p.evaluate(() => window.practiceRoom.game.s.players[0].cash)
        for (let k = 0; k < 6; k++) {
          const next = await p.evaluate(() => {
            const a = window.practiceRoom.game.street.w.city.acts?.[0]
            return a ? window.artist.answer(a) : -1
          })
          if (next < 0) break
          await p.waitForTimeout(195)
          await press(next + 1)
          await p.waitForFunction(
            (k) => (window.practiceRoom.game.street.w.city.acts?.[0]?.step ?? 99) > k,
            k,
          )
        }
        await p.waitForSelector('#streetDesk', { state: 'detached' })
        const result = await p.evaluate(() => window.practiceRoom.game.s.players[0].cash)
        assert.ok(result > start)
        await p.waitForTimeout(220)
        await snap(name + '-win')
        console.log(size, name, result - start)
      }
    } catch (e) {
      await snap('error')
      console.log(
        'error',
        errors,
        await p.evaluate(() => [
          window.C?.use,
          document.getElementById('streetDesk')?.innerText?.slice(0, 260),
        ]),
      )
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
