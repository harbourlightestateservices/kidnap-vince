// BASE must point at the Vite game. Only the venue arrival is staged.
// Use actual keyboard and touch events to change view during the countdown
// and while underway. Reloading the event must keep the last choice.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'
const browser = await launch()
const stops = (process.argv[3] || '53,54,55,56,57,58,59,63').split(',').map(Number)
const sizes = (process.argv[2] || '1360x810,390x844').split(',')
try {
  for (const size of sizes) {
    const { p, finish, snap, tap, touch, errors } = await solo(browser, size, { name: 'sportcams' })
    p.setDefaultTimeout(7500)
    const button = p.locator('.sportCamera')
    const toggle = async () => {
      const before = await button.getAttribute('data-view')
      if (touch) await tap('.sportCamera')
      else await p.keyboard.press('c')
      await p.waitForFunction((old) => document.querySelector('.sportCamera')?.dataset.view !== old, before)
      assert.equal(await button.getAttribute('data-view'), before === 'first' ? 'third' : 'first')
    }
    const enter = async (k) => {
      await p.evaluate(async (k) => {
        const { place } = await import('/shared/city.ts')
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        t.side.leave(0, true)
        delete w.hunt
        delete w.chase
        w.join = true
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        const q = place(k)
        Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        g.s.sus = 0
        t.side.open(0)
        t.side.control(0, 'visit:counter')
        t.side.control(0, 'visit:solo')
        const v = w.city.guests[0],
          f = t.side.rounds.get(v.session)
        window.activeSport = () => ({ elapsed: f.elapsed, stop: v.place, session: v.session })
      }, k)
      await button.waitFor()
      await p.waitForFunction(
        (k) => document.querySelector('#festival header strong')?.textContent === k,
        await p.evaluate(async (k) => (await import('/shared/city.ts')).place(k).game, k),
      )
      await p.waitForTimeout(300)
    }
    try {
      for (const k of stops) {
        await enter(k)
        const initial = await button.getAttribute('data-view')
        assert.equal(initial, [53, 54, 56, 63].includes(k) ? 'third' : 'first')
        const first = await p.evaluate(() => window.activeSport())
        assert.equal(first.stop, k)
        console.log(size, k, 'countdown visible with', -first.elapsed, 'ms remaining')
        assert(first.elapsed < 0, 'Camera should be ready during countdown at stop ' + k)
        const rect = await button.boundingBox()
        assert(rect?.width >= 44 && rect?.height >= 44)
        await toggle()
        await toggle()
        await p.waitForFunction(() => window.activeSport().elapsed > 1700, null, { timeout: 16000 })
        await snap(k + '-' + initial)
        await toggle()
        await p.waitForTimeout(1160)
        const after = await button.getAttribute('data-view')
        await snap(k + '-' + after)
        const next = await p.evaluate(() => window.activeSport())
        assert(next.elapsed > first.elapsed && next.session === first.session)
        assert.equal(
          await p.evaluate((k) => localStorage.getItem('kvs.view.' + k), k),
          after === 'first' ? '1' : '3',
        )
        assert.deepEqual(errors, [])
        await p.evaluate(() => window.practiceRoom.game.street.side.leave(0, true))
        await button.waitFor({ state: 'hidden' })
        console.log(size, k, initial, '→', after)
      }
      if (stops.length) {
        await enter(stops[0])
        assert.equal(
          await button.getAttribute('data-view'),
          [53, 54, 56, 63].includes(stops[0]) ? 'first' : 'third',
        )
      }
    } catch (e) {
      console.log(
        errors,
        await p
          .locator('body')
          .innerText()
          .then((x) => x.slice(0, 530)),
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
