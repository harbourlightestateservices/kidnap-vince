import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const size of process.argv.slice(2)) {
    const { p, touch, tap, snap, errors, finish } = await solo(browser, size, { name: 'visits' })
    try {
      p.on('pageerror', (e) => {
        if (!e.stack?.includes('/@vite/client')) console.log(e.stack?.slice(0, 280))
      })
      p.setDefaultTimeout(4900)
      const enter = async (k) => {
        await p.evaluate(async (k) => {
          const t = window.practiceRoom.game.street,
            w = t.w,
            q = (await import('/shared/city.ts')).place(k)
          if (!w.city?.guests?.[0]) {
            delete w.hunt
            delete w.chase
            w.join = true
            w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
            Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
            t.convoy.start()
            t.step('road')
            t.syncSeats()
            if (q.kind === 'shop') {
              t.leave(0)
              Object.assign(w.people[0], { x: q.x, z: q.z - Math.sign(q.z - q.road) * 2, stamp: 0, seat: -1 })
            }
            t.s.sus = 0
            w.message = ''
          }
        }, k)
        const use = () => (touch ? tap('#use') : p.keyboard.press('e'))
        await p.waitForFunction(() => window.practiceRoom.game.street.w.step === 'road')
        await p.waitForTimeout(340)
        await use()
        await p.waitForSelector('#roomTools', { state: 'visible' })
        await p.waitForTimeout(740)
        await snap(k + '-hall')
        if ([60, 64, 65, 66].includes(k)) {
          await p.evaluate(() => {
            window.practiceRoom.game.street.w.city.guests[0].z = 0.95
          })
          await p.waitForFunction(() => document.querySelector('#use')?.textContent.includes('Wash'))
        }
        await use()
        await p.waitForSelector('#roomService')
        await p.waitForTimeout(170)
        await snap(k + '-desk')
        assert.equal(
          await p.locator('#roomService').evaluate((el) => el.scrollWidth > el.clientWidth + 1),
          false,
        )
        const action = (cmd) => tap('[data-visit="' + cmd + '"]')
        if (k === 49) {
          await action('desk:save')
          await p.waitForFunction(() => window.practiceRoom.game.s.players[0].savings === 10)
          await action('desk:withdraw')
          await p.waitForFunction(() => window.practiceRoom.game.s.players[0].savings === 0)
        }
        if (k === 50) {
          await action('desk:buy:p32')
          await p.waitForFunction(() => window.practiceRoom.game.s.players[0].cash === 43)
        }
        if (k === 68) {
          await action('desk:ride')
          await p.waitForTimeout(4740)
          await snap('vista')
          await p.waitForSelector('#venueHud', { state: 'detached', timeout: 19500 })
          await p.waitForTimeout(520)
          await snap('summit')
          return
        }
        if (k === 51) {
          await action('visit:invite')
          await p.waitForSelector('[data-visit="visit:start"]')
          const hint=p.locator('[data-visit="visit:start"] strong')
          assert.equal(await hint.isVisible(),!touch,'A keyboard shortcut belongs on the keyboard layout')
          if(!touch)assert.equal(await hint.textContent(),'E')
          await snap('forming')
          await action('visit:start')
          await p.waitForSelector('#festival')
          await p.waitForTimeout(5150)
          await snap('court')
          await action('confirm')
          await action('visit:quit')
          await p.waitForSelector('#roomTools')
        } else await tap('#roomService .closeRoom')
        await action('visit:leave')
        await p.waitForSelector('#venueHud', { state: 'detached' })
      }
      for (const k of (process.env.VISITS ?? '49 48 50 47 51 25 59 60 68').split(' ').map(Number)) {
        console.log(size, k)
        await enter(k)
      }
    } catch (e) {
      console.log('FAIL', size, e.stack?.slice(0, 350), errors.slice(0, 2))
      console.log((await p.locator('body').innerText()).slice(0, 370))
      await snap('failed')
      process.exitCode = 1
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
