import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'

// M is the city map outside the terminal and the pilot's landing chart in flight.
const browser = await launch()
try {
  const { p, finish, snap } = await solo(browser, '1360x810', { name: 'flight-chart' })
  try {
    await p.evaluate(async () => {
      const g = window.practiceRoom.game,
        t = g.street,
        w = t.w
      const { place, airport } = await import('/shared/city.ts')
      const q = place(airport)
      delete w.hunt
      delete w.chase
      t.practice = true
      w.join = true
      w.people.forEach((a, i) => Object.assign(a, { seat: i, stamp: 0, inside: false }))
      Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
      t.convoy.start()
      t.step('road')
      t.syncSeats()
      g.s.sus = 0
    })
    await p.waitForTimeout(400)
    await p.keyboard.press('m')
    await p.waitForSelector('#atlas-set')
    await p.keyboard.press('m')
    await p.waitForSelector('#atlas', { state: 'detached' })
    await p.keyboard.press('e')
    await p.waitForSelector('#roomTools')
    await p.keyboard.press('e')
    await p.click('[data-visit="visit:solo"]')
    await p.waitForSelector('#festival canvas')
    await p.waitForFunction(() => {
      const t = window.practiceRoom.game.street
      return t.side.rounds.get(t.w.city.guests[0].session)?.elapsed > 300
    })
    const before = await p.evaluate(() => {
      const t = window.practiceRoom.game.street
      const ev = t.side.rounds.get(t.w.city.guests[0].session)
      const a = ev.data.crew[0]
      Object.assign(a, { mode: 'lift', at: ev.elapsed - 2700 })
      window.chartTarget = () => a.target
      return a.target
    })
    await p.waitForTimeout(750)
    await p.keyboard.press('m')
    await p.waitForTimeout(150)
    assert.equal(await p.locator('#atlas').count(), 0)
    await snap('chart')
    await p.keyboard.press('ArrowRight')
    await p.keyboard.press('Enter')
    await p.waitForFunction((prev) => window.chartTarget() !== prev, before)
    console.log('City map closed and helicopter chart changed destination')
  } catch (err) {
    await snap('fail')
    throw err
  } finally {
    await finish()
  }
} finally {
  await browser.close()
}
