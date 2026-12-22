import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const size of process.argv.slice(2)) {
    const { p, touch, tap, snap, errors, finish } = await solo(browser, size, { name: 'taxi' })
    try {
      p.setDefaultTimeout(6500)
      await p.evaluate(async () => {
        const { place } = await import('/shared/city.ts')
        const t = window.practiceRoom.game.street,
          w = t.w
        delete w.hunt
        w.join = true
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        Object.assign(w.van, { x: 883, z: -146.72, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        t.leave(0)
        const q = place(47)
        Object.assign(w.people[0], { x: q.x, z: q.road + 1, seat: -1, stamp: 0, yaw: 0, pitch: 0 })
        t.s.sus = 0
        w.message = ''
      })
      await p.waitForTimeout(330)
      const map = () => (touch ? tap('#map') : p.keyboard.press('m'))
      await map()
      await tap('[data-tab="sport"]')
      await tap('[data-venue="53"]')
      await tap('#atlas-set')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.city.personalPins?.[0] === 53)
      await p.waitForTimeout(290)
      await snap('on-foot')
      await map()
      await p.waitForSelector('#crew-route')
      await snap('map')
      assert.ok(
        await p.evaluate(() => {
          const r = document.getElementById('atlas-hail').getBoundingClientRect()
          return r.width > 49 && r.y > 0 && r.bottom <= innerHeight && r.right <= innerWidth
        }),
      )
      await tap('#crew-route')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.city.personalPins?.[0] === undefined)
      await map()
      await tap('[data-tab="sport"]')
      await tap('[data-venue="53"]')
      const fare = Number((await p.locator('#atlas-hail').textContent()).split('$')[1])
      await tap('#atlas-hail')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.city.guests?.[0]?.ride?.type === 'taxi')
      await p.waitForTimeout(1220)
      await snap('in-cab')
      await p.waitForFunction(() => !window.practiceRoom.game.street.w.city.guests?.[0], null, {
        timeout: 20000,
      })
      await p.waitForTimeout(580)
      await snap('on-pier')
      const [wallet, x] = await p.evaluate(() => [
        window.practiceRoom.game.s.players[0].cash,
        window.practiceRoom.game.street.w.people[0].x,
      ])
      assert.equal(wallet, 45 - fare)
      assert.equal(x, 712)
      if (touch) await tap('#use')
      else await p.keyboard.press('e')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.city.guests?.[0]?.place === 53)
      console.log(size, wallet, x)
    } catch (e) {
      console.log(errors)
      await snap('error')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
