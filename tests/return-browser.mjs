// Exercise the same optional return control with a thumb or keyboard.
import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const size of ['390x844', '1180x675']) {
    const { p, tap, touch, snap, finish } = await solo(browser, size, { name: 'return', seed: 112 })
    p.setDefaultTimeout(30000)
    const setup = async () => {
      await p.evaluate(async () => {
        const { select } = await import('/server/city.ts')
        const t = window.practiceRoom.game.street,
          w = t.w
        delete w.hunt
        delete w.chase
        w.join = true
        t.practice = true
        select(w, 6)
        w.fleet.forEach((v, k) => t.convoy.park(k))
        w.people.forEach((p, i) => Object.assign(p, { seat: i ? i : -1, stamp: 0, kart: -1, inside: false }))
        Object.assign(w.people[0], { x: 1220.4, z: -14.36, yaw: 0 })
        t.nextLeg()
        t.syncSeats()
      })
      await p.locator('#rideToggle[data-role=walkBack]').waitFor()
    }
    await setup()
    const use = () => (touch ? tap('#rideToggle') : p.keyboard.press('x'))
    await use()
    await p.waitForFunction(() => document.querySelector('#rideToggle span')?.textContent === 'Stop walking')
    await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].z < -15)
    await snap('assisted')
    if (touch) await use()
    else await p.keyboard.press('d')
    await p.waitForFunction(() => document.querySelector('#rideToggle span')?.textContent === 'Walk to ride')
    await use()
    await p.waitForFunction(() => window.practiceRoom.game.street.w.step === 'road')
    assert.equal(await p.evaluate(() => window.practiceRoom.game.street.w.people[0].seat), 0)
    await snap('departed')
    await finish()
    console.log('Walk-back followed the pier, stopped and boarded safely', size)
  }
} finally {
  await browser.close()
}
