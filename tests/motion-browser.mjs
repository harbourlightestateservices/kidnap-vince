import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
const specs = process.argv.slice(2)
try {
  for (const size of specs.length ? specs : ['1180x675', '390x844']) {
    const { p, snap, touch, tap, finish } = await solo(browser, size, { name: 'motion-checks', seed: 112 })
    p.setDefaultTimeout(Number(process.env.PLAYWRIGHT_LAB_TIMEOUT) || 35000)
    try {
      await p.evaluate(() => {
        const { game } = window.practiceRoom
        const t = game.street,
          w = t.w
        delete w.hunt
        delete w.chase
        w.join = true
        w.until = 0
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        Object.assign(w.van, { x: 95, z: -149, yaw: -Math.PI / 2, speed: 11.8 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        game.s.sus = 0
      })
      await p.waitForFunction(() => window.practiceRoom.game.street.w.van.damage > 15)
      await p.waitForFunction(() => Math.abs(window.practiceRoom.game.street.w.van.speed) < 0.12)
      await snap('impact')
      const readout = async () =>
        p.locator('#gauge').evaluate((el) => ({
          text: el.textContent,
          prompt: el.getAttribute('aria-label'),
          severity: el.dataset.wear,
        }))
      const damaged = await readout()
      const overlaps = await p.locator('#gauge').evaluate((el) => {
        const r = el.getBoundingClientRect()
        return Array.from(document.querySelectorAll('#rideToggle, #pedals button, #use, #aux button, #guide'))
          .filter((o) => {
            const q = o.getBoundingClientRect()
            return (
              q.width &&
              q.height &&
              q.right > r.left &&
              q.left < r.right &&
              q.bottom > r.top &&
              q.top < r.bottom
            )
          })
          .map((o) => o.id || o.textContent)
      })
      assert.deepEqual(overlaps, [])
      assert.match(damaged.prompt || '', /damage/i)
      assert.match(damaged.prompt || '', /hold/i)
      const touchContext = touch && (await p.context().newCDPSession(p))
      if (touch) {
        const rect = await p.locator('#pedals [data-role=Space]').boundingBox()
        await touchContext.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: rect.x + 20, y: rect.y + 20 }],
        })
      } else await p.keyboard.down('Space')
      try {
        await p.waitForFunction(() => (window.practiceRoom.game.street.w.van.repair || 0) > 0.1)
        await p.locator('#gauge[data-wear=repair]').waitFor()
        await snap('repair')
        await p.waitForFunction(() => !window.practiceRoom.game.street.w.van.damage)
      } finally {
        if (touch) await touchContext.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        else await p.keyboard.up('Space')
      }
      await p.locator('#gauge[data-wear=repair]').waitFor({ state: 'detached' })
      await snap('ready')
      assert.doesNotMatch((await readout()).prompt || '', /damage/i)

      await p.evaluate(
        async (origin) => {
          const { game } = window.practiceRoom
          const t = game.street,
            w = t.w
          const { roadZ } = await import('/shared/road.ts')
          const alpha = Math.PI - Math.atan((roadZ(origin + 2) - roadZ(origin - 2)) / 4)
          const cos = Math.cos(alpha),
            sin = Math.sin(alpha)
          window.jettyPose = (d, left = -1.823) => ({
            x: origin + left * cos - d * sin,
            z: roadZ(origin) + 11.55 - left * sin - d * cos,
            yaw: -alpha,
            pitch: -0.2,
            speed: 0,
          })
          delete w.hunt
          delete w.chase
          w.join = true
          w.until = 0
          w.people.forEach((q, i) => Object.assign(q, { seat: i, stamp: 0, inside: false }))
          Object.assign(w.van, { x: origin, z: roadZ(origin), yaw: Math.PI / 2, speed: 0 })
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          game.s.sus = 0
        },
        touch ? 1323 : 712,
      )
      await p.waitForSelector('#fp.driving')
      await p.evaluate((touch) => {
        const { game } = window.practiceRoom
        Object.assign(game.street.w.people[0], window.jettyPose(touch ? 19 : 7.3), {
          seat: -1,
          lastSeat: 0,
          stamp: game.now + 750,
        })
      }, touch)
      await p.waitForSelector('#fp:not(.driving)')
      await p.waitForFunction(
        () => window.practiceRoom.game.now >= window.practiceRoom.game.street.w.people[0].stamp,
      )
      if (!touch) {
        await p.waitForTimeout(900)
        await snap('stairs')

        await p.keyboard.down('KeyW')
      }
      await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].swimming)
      if (!touch) {
        await p.waitForTimeout(1200)
        await p.keyboard.up('KeyW')
      }
      await p.waitForTimeout(500)
      await snap('swimming')

      assert.equal(await p.locator('#task').innerText(), 'Swimming')
      assert.match(await p.locator('#goal').innerText(), /steps/i)
      assert.match(await p.locator('#guide').textContent(), /Stroke/i)
      assert.match(await p.locator('#navpoint').innerText(), /STEPS/)
      const conflicts = await p.locator('#navpoint').evaluate((el) => {
        const r = el.getBoundingClientRect()
        const crowded = Array.from(document.querySelectorAll('#checkin,#journey,#map'))
          .filter((o) => {
            const q = o.getBoundingClientRect()
            return (
              q.width &&
              q.height &&
              q.right > r.left &&
              q.left < r.right &&
              q.bottom > r.top &&
              q.top < r.bottom
            )
          })
          .map((o) => o.id)
        if (r.right > innerWidth || r.left < 0) crowded.push('window')
        return crowded
      })
      assert.deepEqual(conflicts, [])
      if (touch) {
        const stroke = await p.locator('#partyActions [data-role=jump]').boundingBox()
        const phone = await p.locator('#checkin').boundingBox()
        if (phone) assert.ok(phone.y + phone.height <= stroke.y, 'phone covers Stroke')
      }
      if (touch) await tap('#partyActions [data-role=jump]')
      else await p.keyboard.press('Space')
      await p.waitForFunction(() => !!window.practiceRoom.game.street.w.people[0].strokeAt)
      if (touch) await tap('#partyActions [data-role=centre]')
      else await p.keyboard.press('KeyQ')
      await p.waitForTimeout(520)
      await snap('swim-exit')
      const q = await p.evaluate(() => window.practiceRoom.game.street.w.people[0])

      assert.ok(Math.cos(q.yaw) > 0.9)
      if (!touch) {
        await p.keyboard.down('KeyW')
        await p.waitForFunction(() => !window.practiceRoom.game.street.w.people[0].swimming)
        await p.waitForTimeout(1550)
        await p.keyboard.up('KeyW')
        await snap('deck')
      }

      // A stopped hydrant vault must finish with no movement key held.
      await p.evaluate(() => {
        const t = window.practiceRoom.game.street
        Object.assign(t.w.van, { x: 332, z: -149, yaw: Math.PI / 2, speed: 0 })
        t.sit(0, 0)
      })
      await p.waitForSelector('#fp.driving')
      await p.evaluate(() => {
        const t = window.practiceRoom.game.street
        Object.assign(t.w.people[0], {
          x: 341.18,
          z: -138.15,
          yaw: Math.PI / 2,
          pitch: -0.79,
          seat: -1,
          stamp: t.now + 750,
        })
      })
      await p.waitForSelector('#fp:not(.driving)')
      await p.waitForFunction(
        () => window.practiceRoom.game.now >= window.practiceRoom.game.street.w.people[0].stamp,
      )
      assert.match(await p.locator('#goal').innerText(), /vault/i)
      await snap('hydrant')
      if (touch) await tap('#partyActions [data-role=jump]')
      else await p.keyboard.press('Space')
      await p.waitForFunction(() => {
        const q = window.practiceRoom.game.street.w.people[0]
        return q.x > 342.5 && q.vaultAt === undefined && !q.lift
      })
      await snap('vault')
      console.log('Passed impact, repairs, swim exit and vault', size)
    } catch (error) {
      console.error(
        size,
        await p.evaluate(() => {
          const t = window.practiceRoom?.game.street
          const q = t?.w.people[0]
          return q && { step: t.w.step, yaw: q.yaw, x: q.x, z: q.z, seat: q.seat, now: t.now, stamp: q.stamp }
        }),
      )
      await snap('failure')
      throw error
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
