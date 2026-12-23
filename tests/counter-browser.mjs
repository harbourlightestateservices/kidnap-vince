import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const size of process.argv.slice(2)) {
    const { p, errors, snap, tap, touch, finish } = await solo(browser, size, { name: 'counter' })
    try {
      p.setDefaultTimeout(6400)
      for (const k of (process.env.VISITS ?? '1 3 5 7 16 17 18 19 20 21 49').split(' ').map(Number)) {
        await p.evaluate(async (k) => {
          const t = window.practiceRoom.game.street,
            w = t.w,
            q = (await import('/shared/city.ts')).place(k)
          delete w.hunt
          delete w.chase
          w.join = true
          w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
          Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          t.s.sus = 0
          t.side.open(0)
          if (k === 49) {
            Object.assign(w.city.guests[0], { x: -3.69, z: 0, yaw: -1.57 })
            t.side.control(0, 'visit:shelf')
          } else t.side.control(0, 'visit:counter')
        }, k)
        await tap('[data-visit="visit:solo"]')
        await p.waitForSelector('#festival')
        await p.evaluate(() => {
          const t = window.practiceRoom.game.street
          window.round = t.side.view(t.s, 0).world.festival
          window.round.elapsed = -320
        })
        await p.waitForTimeout(1050)
        const b = await p.locator('#festival canvas').boundingBox()
        const hit = async (index = 0, n = 1, row = 0) => {
          const width = Math.min(b.width - 22, n === 4 ? 530 : n === 3 ? 486 : 600)
          const x = b.x + b.width / 2 - width * 0.5 + (width * (index + 0.5)) / n,
            y = b.y + b.height - Math.min(b.height * 0.106, 48) - row
          if (touch) await p.touchscreen.tap(x, y)
          else await p.mouse.click(x, y)
        }
        const key = (index = 0, n = 1) =>
          touch ? hit(index, n) : p.keyboard.press(n === 1 ? 'Space' : 'Digit' + (index + 1))
        console.log(size, k, await p.evaluate(() => window.round.kind))
        if (k === 1) {
          if (touch) {
            const d = await p.context().newCDPSession(p)
            const touchPoints = [{ x: b.x + b.width * 0.5, y: b.y + b.height - 35 }]
            await d.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
            await p.waitForFunction(() => window.round.data.crew[0].level > 0.2)
            await snap(k + '-action')
            await d.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            await d.detach()
          } else {
            await p.keyboard.down('Space')
            await p.waitForFunction(() => window.round.data.crew[0].level > 0.2)
            await snap(k + '-action')
            await p.keyboard.up('Space')
          }
          await p.waitForFunction(() => window.round.data.crew[0].n === 1)
        } else {
          await snap(k + '-action')
          if (k <= 7) {
            const recipe = await p.evaluate(() =>
              Math.min(2, Math.floor((window.round.data.targets[0] - 0.36) * 7)),
            )
            await key(k === 7 ? recipe : 0, k === 7 ? 3 : 1)
            await p.waitForFunction(() => window.round.data.crew[0].n === 1)
            if (k === 7) assert.equal(await p.evaluate(() => window.round.data.crew[0].hits), 1)
          } else if (k === 49) {
            for (let i = 0; i < 8; i++) {
              const note = await p.evaluate(() => window.round.data.melody[window.round.data.crew[0].step])
              await p.waitForFunction(() => {
                const f = window.round,
                  a = f.data.crew[0],
                  t = (f.elapsed - a.start) * 0.001 * (0.56 + a.step * 0.046)
                const u = t % 2,
                  aim = 0.17 + 0.22 * f.data.melody[a.step]
                return t > 0 && Math.abs(1 - Math.abs(1 - u) - aim) < 0.057
              })
              await key(note, 4)
              await p.waitForFunction((n) => window.round.data.crew[0].step > n, i)
            }
            await p.waitForSelector('#roomService')
            await snap('vault-cleared')
            assert.ok(await p.evaluate(() => window.practiceRoom.game.s.players[0].cash > 95))
            await tap('.closeRoom')
          } else if (k === 16) {
            const first = await p.evaluate(() => window.round.data.pattern[0])
            if (touch) {
              const width = Math.min(660, b.width - 2 * Math.max(7, Math.min(24, b.width * 0.023)))
              await p.touchscreen.tap(b.x + b.width / 2 + (width * (first - 1)) / 3, b.y + b.height - 48)
            } else await key(first, 3)
            await p.waitForFunction(() => window.round.data.crew[0].selected >= 0)
            await snap(k + '-slide')
            await p.waitForFunction(() => window.round.elapsed >= 4090*(0.403+0.206*window.round.data.guests[0]))
            if(touch) await hit(1,3)
            else await p.keyboard.press('Space')
            await p.waitForFunction(() => window.round.data.crew[0].hits === 1)
          }
        }
        if (k !== 49) {
          await tap('#leaveRound')
          await tap('[data-visit="visit:quit"]')
        }
        await tap('[data-visit="visit:leave"]')
        await p.waitForSelector('#venueHud', { state: 'detached' })
        assert.equal(errors.length, 0)
      }
    } catch (e) {
      console.log('FAIL', size, e.stack?.slice(0, 350), errors.slice(0, 2))
      console.log((await p.locator('body').innerText()).slice(0, 260))
      await snap('failed')
      process.exitCode = 1
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
