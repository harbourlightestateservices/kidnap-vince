import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const sizes = process.argv.slice(2)
  for (const size of sizes.length ? sizes : ['390x844', '1320x780', '568x320', '320x568']) {
    const { p, tap, snap, finish, errors } = await solo(browser, size, { name: 'gallery' })
    try {
      await p.evaluate(() => {
        const r = window.practiceRoom,
          g = r.game
        g.street.outing.lose(0, 'Street')
        g.street.w.people[0].arrestedAt = g.now - 21000
        r.dirty = true
        r.tick()
      })
      await p.locator('#audience').waitFor()
      const get = () => p.locator('#audience b').innerText()
      const name = await get()
      await tap('[data-watch="1"]')
      assert.notEqual(await get(), name)
      await tap('[data-cheer]')
      await p.waitForSelector('#encourage')
      assert.equal(await p.evaluate(() => window.practiceRoom.game.tallies[0].cheer), 1)
      await snap('cheer')
      await tap('[data-watch="-1"]')
      assert.equal(await get(), name)
      await tap('#standins summary')
      await snap('crew')
      await tap('[data-standin="Dominic"]')
      await p.waitForSelector('#audience', { state: 'hidden' })
      assert.equal(await p.locator('#ui').getAttribute('data-me'), 'Dominic')
      console.log('PASS', size, 'switch camera, shout, switch back, stand-in')
    } catch (e) {
      console.log(errors, await p.evaluate(() => document.body.innerText.slice(-370)))
      await snap('error')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
