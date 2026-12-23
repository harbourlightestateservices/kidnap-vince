// BASE points at a Vite --dev server. Stage only the arrival. The game sends
// sanitized snapshots to the same canvas and input handlers used in a room.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'
const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['1360x820', '390x844']) {
    const { p, finish, touch, snap, errors } = await solo(browser, size, {
      length: 6,
      seed: 872,
      name: 'golf-third',
    })
    try {
      await p.evaluate(async () => {
        const { place } = await import('/shared/city.ts')
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w,
          loc = place(13)
        delete w.hunt
        w.chase = undefined
        w.join = true
        w.city.pin = w.stop = w.trip = 13
        w.sign = loc.name
        Object.assign(w.van, { x: loc.x - 2, z: loc.road + 2.48, yaw: Math.PI / 2, speed: 0 })
        w.checkpoint = { ...w.van }
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, yaw: 0, pitch: -0.1 }))
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        g.s.sus = 0
        const old = CanvasRenderingContext2D.prototype.fillText
        window.puttLabels = {}
        CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...args) {
          if (this.canvas.parentElement?.id === 'festival')
            window.puttLabels[s] = { x, y, t: performance.now() }
          return old.call(this, s, x, y, ...args)
        }
        t.enterVenue(w.people[0])
      })
      await p.waitForSelector('#festival canvas')
      await p.waitForSelector('#festival aside[hidden]', { state: 'attached' })
      await p.waitForFunction(() => window.puttLabels.PUTT && window.puttLabels['MAP  +'])
      const r = await p.locator('#festival canvas').boundingBox()
      const point = ({ x, y }) => [x + r.x, y + r.y]
      const tap = (pos) => (touch ? p.touchscreen.tap(...point(pos)) : p.mouse.click(...point(pos)))
      const current = () =>
        p.evaluate(() =>
          Object.fromEntries(
            Object.entries(window.puttLabels).filter(([, v]) => performance.now() - v.t < 320),
          ),
        )
      const raw = () => p.evaluate(() => window.practiceRoom.game.street.w.festival)
      await p.waitForTimeout(138)
      await snap('tee')
      const labels = await current()
      if (touch) await tap(labels['MAP  +'])
      else await p.keyboard.press('c')
      await p.waitForFunction(() => window.puttLabels['MAP  −'])
      await snap('map')
      const aim = await p.evaluate(async () => {
        const { golfLayout, golfMap } = await import('/src/festival/golf.ts')
        const { courses } = await import('/shared/festival/golf.ts')
        const { width: w, height: h } = document.querySelector('#festival canvas').getBoundingClientRect()
        const [x, y] = golfMap(golfLayout({ w, h }), true, courses[0]).point(1.8, 7.3)
        return { x, y }
      })
      await tap(aim)
      await p.waitForTimeout(126)
      assert.equal((await raw()).data.balls[0].shots, 0)
      if (touch) await tap((await current())['MAP  −'])
      else await p.keyboard.press('c')
      if (touch) await tap(labels['L SPIN'])
      else await p.keyboard.press('z')
      await p.waitForFunction(() => window.puttLabels['RESET'] || window.puttLabels['Z  RESET'])
      await snap('spin')
      if (touch) await tap(labels['L SPIN'])
      else await p.keyboard.press('z')
      const power = labels['POWER   W / S'] || labels.POWER
      const value = Object.entries(labels).find(([k]) => k.endsWith('%'))[1]
      if (touch) {
        const c = await p.context().newCDPSession(p)
        const x = r.x + r.width * 0.45,
          y = r.y + r.height * 0.5
        const drag = (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints })
        await drag('touchStart', [{ x, y, id: 1 }])
        await drag('touchMove', [{ x: x + 33, y, id: 1 }])
        await drag('touchEnd', [])
      } else {
        await p.keyboard.down('d')
        await p.waitForTimeout(267)
        await p.keyboard.up('d')
        await p.keyboard.press('w')
      }
      await p.waitForTimeout(260)
      await snap('aim')
      const fresh = await current()
      // The flag can move to a screen-edge arrow after a long drag.
      const pin = Object.entries(fresh)
        .filter(([s]) => /^(?:‹ )?\d+\.\d m(?: ›)?$/.test(s))
        .sort((a, b) => b[1].t - a[1].t)[0]?.[1]
      assert.ok(pin, 'Missing flag distance')
      await tap(pin)
      await tap({ x: (power.x + value.x) / 2, y: power.y + 11 })
      await p.waitForFunction(() => Object.keys(window.puttLabels).some((s) => s.startsWith('On line!')))
      await snap('ready')
      if (touch) await tap(labels.PUTT)
      else await p.keyboard.press('Space')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.festival.data.balls[0].shots > 0)
      await p.waitForTimeout(104)
      await snap('swing')
      await p.waitForTimeout(395)
      await snap('roll')
      await p.waitForFunction(() => window.puttLabels['HOLE IN ONE!'], null, { timeout: 4200 })
      await p.waitForTimeout(310)
      await snap('scored')
      assert.deepEqual((await raw()).data.balls[0].card, [1])
      if (process.env.GOLF_GALLERY === '1') {
        for (let n = 1; n < 9; n++) {
          // Fast forward the regular server clock until the next tee.
          await p.evaluate(() => (window.practiceRoom.game.s.fastMode = true))
          await p.waitForFunction(
            (k) => {
              const g = window.practiceRoom.game
              if (g.street.w.festival?.data?.hole !== k) return false
              g.s.fastMode = false
              return true
            },
            n,
            { timeout: 10000 },
          )
          await p.waitForTimeout(530)
          await snap('hole-' + (n + 1))
        }
      } else {
        await p.waitForFunction(() => window.practiceRoom.game.street.w.festival.data.hole === 1, null, {
          timeout: 29000,
        })
        await snap('hole-2')
      }
      console.log(size, 'camera + input + 1st cup', (await raw()).data.hole + 1, 'holes viewed')
    } catch (e) {
      console.error(
        'Page errors',
        errors,
        'Recent labels',
        await p.evaluate(() => Object.keys(window.puttLabels || {}).slice(-16)),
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
