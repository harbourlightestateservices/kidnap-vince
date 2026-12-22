// Drive actual counters and ride controls through the development room.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launch, solo } from './solo-lab.mjs'

const browser = await launch()
await mkdir('.tmp/first', { recursive: true })
const args = process.argv.slice(2)
try {
  for (const size of args.length ? args : ['1280x820', '390x844']) {
    const { p, finish, tap, touch, snap, errors } = await solo(browser, size, {
      length: 6,
      seed: 112,
      name: 'transport',
    })
    const use = () => (touch ? tap('#use') : p.keyboard.press('e'))
    try {
      await p.evaluate(async () => {
        // Capture actual scene orientation without adding a test hook to the runtime.
        const path = performance
          .getEntriesByType('resource')
          .find((r) => r.name.includes('/src/transport.ts'))
        const { Transport } = await import(path?.name ?? '/src/transport.ts')
        const frame = Transport.prototype.frame
        const dispose = Transport.prototype.dispose
        window.ridesEnded = 0
        Transport.prototype.frame = function (stage, v, ts) {
          frame.call(this, stage, v, ts)
          window.lastRide = {
            stop: v.place,
            progress: -v.ride.start / (v.ride.end - v.ride.start),
            pan: this.pan,
            tilt: this.tilt,
            look: this.camera.rotation.y,
            calls: stage.gl.info.render.calls,
            geo: stage.gl.info.memory.geometries,
            textures: stage.gl.info.memory.textures,
          }
        }
        Transport.prototype.dispose = function () {
          dispose.call(this)
          window.ridesEnded++
        }
      })
      const swipe = async () => {
        const { width, height } = p.viewportSize()
        const x = Math.round(width * 0.68),
          y = Math.round(height * 0.47)
        if (touch) {
          const client = await p.context().newCDPSession(p)
          const send = (type, dx, dy) =>
            client.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y: y + dy, id: 1 }],
            })
          try {
            await send('touchStart', 0, 0)
            for (let j = 1; j <= 8; j++) await send('touchMove', -14 * j, 4 * j)
            await send('touchEnd', 0, 0)
          } finally {
            await client.detach()
          }
        } else {
          await p.mouse.move(x, y)
          await p.mouse.down()
          await p.mouse.move(x - 215, y + 63, { steps: 12 })
          await p.mouse.up()
          await p.evaluate(() => document.exitPointerLock())
        }
      }
      const test = async (k) => {
        const arrival = await p.evaluate(async (k) => {
          const t = window.practiceRoom.game.street,
            w = t.w
          const { place } = await import('/shared/city.ts')
          const q = place(k)
          delete w.hunt
          delete w.chase
          w.join = true
          w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
          Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          t.s.sus = 0
          w.message = ''
          w.city.votes[0] = 1
          window.lastRide = null
          return place(k === 67 ? 1 : k === 68 ? 69 : 68).x
        }, k)
        await p.waitForTimeout(400)
        await use()
        await p.waitForSelector('#roomTools')
        await p.waitForTimeout(440)
        await use()
        await p.waitForSelector('#roomService')
        await tap('[data-visit="desk:ride"]')
        await p.waitForSelector('.enroute')
        await p.waitForFunction((k) => window.lastRide?.stop === k, k, { timeout: 3400 })
        const before = await p.evaluate(() => window.ridesEnded)
        const label = k === 67 ? 'taxi' : k === 68 ? 'lift' : 'descent'
        const at = (ms) => p.waitForFunction((ms) => window.lastRide.progress >= ms, ms)
        await at(0.047)
        await snap(label + '-embark')
        await at(k === 67 ? 0.301 : k === 68 ? 0.414 : touch ? 0.449 : 0.412)
        const shot = '.tmp/first/transport-' + label + (touch ? '-phone' : '') + '.jpg'
        await p.screenshot({ path: shot, quality: 94 })
        const start = await p.evaluate(() => window.lastRide)
        assert.ok(Math.abs(start.pan) < 0.04, 'starts facing the route')
        await swipe()
        await p.waitForFunction(() => Math.abs(window.lastRide.pan) > 0.12, {}, { timeout: 1700 })
        await p.waitForTimeout(165)
        const after = await p.evaluate(() => window.lastRide)
        assert.ok(Math.abs(after.look - start.look) > 0.08, 'the cabin follows the passenger’s look')
        assert.ok(Math.abs(after.tilt) > 0.015, 'vertical look is active')
        await snap(label + '-look')
        await at(0.923)
        await snap(label + '-approach')
        await p.waitForSelector('#venueHud', { state: 'detached', timeout: 5500 })
        await p.waitForFunction((n) => window.ridesEnded > n, before)
        const actual = await p.evaluate(() => window.practiceRoom.game.street.w.people[0].x)
        assert.ok(Math.abs(actual - arrival) < 0.6, 'passenger gets off at the selected destination')
        console.log(
          size,
          label,
          start.calls + ' draw calls',
          start.geo + ' geometries',
          start.textures + ' textures',
          'pan',
          after.pan.toFixed(2),
          'tilt',
          after.tilt.toFixed(2),
        )
      }
      for (const k of (process.env.RIDES ?? '67 68 69').split(' ').map(Number)) await test(k)
    } catch (e) {
      console.log('FAIL', size, e.stack?.slice(0, 360), errors.slice(0, 1))
      console.log((await p.locator('body').innerText()).slice(0, 430))
      console.log(await p.evaluate(() => window.lastRide))
      await snap('failed')
      process.exitCode = 1
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
