import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const size of process.argv.slice(2)) {
    const { p, touch, tap, snap, finish } = await solo(browser, size, { name: 'shifts' })
    try {
      p.setDefaultTimeout(6000)
      for (const kind of ['stock', 'wash', 'mirror']) {
        await p.evaluate(async (kind) => {
          const g = window.practiceRoom.game,
            t = g.street,
            w = t.w
          const { place } = await import('/shared/city.ts')
          const q = place(kind === 'stock' ? 48 : 60)
          t.side.leave(0, true)
          delete w.hunt
          delete w.chase
          w.join = true
          w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
          Object.assign(w.van, { x: q.x - 1, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          g.s.sus = 10
          t.side.open(0)
          const v = w.city.guests[0]
          if (kind === 'wash') v.z = 0.95
          if (kind !== 'wash') Object.assign(v, { x: 4, z: 0, yaw: Math.PI / 2 })
          t.side.control(0, 'visit:' + (kind === 'wash' ? 'counter' : 'back'))
          window.desk = v
        }, kind)
        await p.waitForSelector('[data-visit="desk:help"]')
        await tap('[data-visit="desk:help"]')
        await p.waitForSelector('.roomTask.' + kind)
        await p.waitForTimeout(320)
        await snap(kind)
        const n = await p.evaluate(() => desk.errand.pattern.length)
        for (let j = 0; j < n; j++) {
          await p.waitForFunction((j) => desk.errand.step === j && !desk.errand.lock, j)
          const result = await p.evaluate(() => {
            const a = [...document.querySelectorAll('.roomTask button')]
            const answer = document.querySelector('#roomService h2').innerText
            const idx = a.findIndex(
              (v) => v.querySelector('b').innerText.toLowerCase() === answer.toLowerCase(),
            )
            const rect = (b) => {
              const r = b.getBoundingClientRect()
              return (
                r.x >= 0 &&
                r.y >= 0 &&
                r.bottom <= innerHeight + 1 &&
                r.right <= innerWidth + 1 &&
                b.scrollWidth <= b.clientWidth + 2
              )
            }
            return {
              answer,
              idx,
              all: a.map((el) => [el.innerText, rect(el)]),
              bar: document.querySelector('#clockTrack').value,
            }
          })
          assert.ok(
            result.idx >= 0 && result.bar > 0 && result.all.every(([, a]) => a),
            JSON.stringify(result),
          )
          if (touch) await p.locator('.roomTask button').nth(result.idx).tap()
          else await p.keyboard.press(String(result.idx + 1))
        }
        await p.waitForFunction(() => !desk.errand)
        const outcome = await p.evaluate(() => desk.note)
        assert.match(outcome, /Night shift complete|half visibility|Ready for photos/)
        console.log(size, kind, outcome)
        await tap('#roomService .closeRoom')
      }
    } catch (e) {
      await snap('failed')
      console.error((await p.innerText('body')).slice(-330))
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
