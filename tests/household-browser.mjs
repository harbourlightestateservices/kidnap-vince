import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const [size, who] of [
    ['1180x675', 'Brandon'],
    ['390x844', 'Vince'],
  ]) {
    const { p, finish, errors, snap } = await solo(browser, size, { name: 'household', who })
    try {
      await p.evaluate(async () => {
        const stageModule = performance
          .getEntriesByType('resource')
          .find((e) => e.name.includes('/src/stage.ts'))
        const { Stage } = await import(stageModule.name)
        const draw = Stage.prototype.draw
        Stage.prototype.draw = function (ts) {
          const r = draw.call(this, ts)
          window.houseStage = this
          return r
        }
      })
      await p.waitForFunction(() => window.houseStage?.first?.active)
      await p.evaluate(async () => {
        const { homes, sofa } = await import('/shared/homes.ts')
        const u = window.houseStage.controls,
          i = u.me,
          g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        g.s.paintWon = true // Start at the post-match doorstep.
        w.stop = w.trip = 9
        delete w.hunt
        delete w.chase
        w.city.done = [0, 12, 10, 2, 4, 11, 8, 15, 6, 13, 14]
        w.city.pin = 9
        t.enterVenue()
        const r = w.bedrooms[i],
          h = homes[i],
          p = w.people[i]
        Object.assign(r, { done: 2, wife: 53, baby: 55 })
        Object.assign(r.home, { frontOpen: 1, listenAt: 4 })
        Object.assign(p, {
          x: h.x + 2.8 * h.side,
          z: h.z - 20.98,
          yaw: Math.atan2((sofa.x - 2.8) * h.side, -20.98 - sofa.z),
          pitch: -0.33,
        })
        u.yaw = p.yaw
        u.pitch = p.pitch
      })
      await p.waitForSelector('#fp.bedroom')
      await p.waitForTimeout(580)
      await snap('sofa')
      await p.waitForFunction(() => document.querySelector('#sleepers p small').textContent === 'Pet calm')
      await snap('quiet')
      const snapshot = await p.evaluate(() => {
        const t = window.practiceRoom.game.street
        const r = t.w.bedrooms[window.houseStage.controls.me]
        return [r.home.pet.settled, r.wife, r.baby]
      })
      console.log(who, snapshot)
      assert(snapshot[0] && snapshot[1] < 18 && snapshot[2] < 17)
    } catch (e) {
      console.log(errors, (await p.locator('body').innerText()).slice(0, 420))
      await snap('error')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
