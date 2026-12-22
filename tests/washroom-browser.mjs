import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'
const browser = await launch()
try {
  for (const size of (process.argv[2] || '1360x810,390x844,568x320').split(',')) {
    const { p, tap, touch, snap, finish, errors } = await solo(browser, size, { name: 'washroom' })
    p.setDefaultTimeout(8000)
    const use = () => (touch ? tap('#use') : p.keyboard.press('e'))
    try {
      await p.evaluate(async () => {
        const t = window.practiceRoom.game.street,
          w = t.w,
          q = (await import('/shared/city.ts')).place(60)
        delete w.hunt
        delete w.chase
        w.join = true
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        Object.assign(w.van, { x: q.x - 1, z: q.road + 2.48, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        t.s.sus = 0
        w.message = ''
        w.until = 0
        w.people[0].buzz = { units: 4, spores: 0 }
        window.toilet = () => w.city.guests?.[0]
      })
      await p.waitForFunction(() => document.getElementById('use')?.textContent.includes('Enter'))
      await use()
      await p.waitForSelector('#roomTools')
      await p.waitForTimeout(575)
      await snap('hall')
      if (touch) {
        // First-person room controls are the same touch stick as on the street.
        const rect = await p.locator('#joystick').boundingBox()
        assert(rect)
        const d = await p.context().newCDPSession(p)
        const finger = (dx, dy) => [
          { x: rect.x + rect.width * (0.5 + dx), y: rect.y + rect.height * (0.5 + dy) },
        ]
        await d.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger(0, 0) })
        await d.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(0.25, -0.415) })
        await p.waitForFunction(() => window.toilet().z < -0.52)
        await d.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await d.detach()
      } else {
        await p.keyboard.press('q')
        await p.keyboard.down('w')
        await p.waitForFunction(() => window.toilet().z < -0.66)
        await p.keyboard.up('w')
      }
      await p.waitForTimeout(313)
      await snap('toilet')
      await p.waitForFunction(() => document.getElementById('use')?.textContent.includes('Use toilet'))
      await use()
      await p.waitForFunction(() => window.toilet()?.stall?.elapsed > 1470)
      await snap('stall')
      await p.waitForSelector('[data-visit="visit:flush"]')
      await snap('flush')
      if (touch) await tap('[data-visit="visit:flush"]')
      else await p.keyboard.press('e')
      await p.waitForFunction(() => window.toilet()?.stall?.flush !== undefined)
      assert((await p.evaluate(() => window.toilet()?.stall?.flush)) < 5550)
      await p.waitForFunction(() => !window.toilet()?.stall)
      assert.equal(await p.evaluate(() => window.practiceRoom.game.street.w.people[0].buzz), undefined)
      await p.waitForTimeout(350)
      await snap('done')
      await tap('[data-visit="visit:leave"]')
      await p.waitForSelector('#venueHud', { state: 'detached' })
      assert.deepEqual(errors, [])
      console.log(size, 'walked to a stall, used toilet and flushed manually, sober')
    } catch (e) {
      console.log(
        size,
        await p.evaluate(() => [window.toilet?.(), document.getElementById('use')?.textContent]),
        errors.slice(-1),
      )
      await snap('failed')
      process.exitCode = 1
      console.error(e.stack?.slice(0, 230))
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
