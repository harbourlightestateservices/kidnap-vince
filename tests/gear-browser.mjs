import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length
    ? sizes
    : ['320x568', '390x844', '568x320', '667x375', '844x390', '1360x820']) {
    const { p, tap, snap, finish } = await solo(browser, size, { name: 'prize-check' })
    try {
      await p.evaluate(() => {
        const r = window.practiceRoom,
          g = r.game,
          s = g.s
        s.order = s.players.map((a) => a.id)
        s.players[0].gear = [3, 22, 5, 16, 20, 21, 33, 14, 11, 0]
        s.outfit = 0
        g.draft()
        s.hand = [9, 2, 27, 26, 5, 39]
        r.setPaused(true) // hold while capturing the six cards on slow CI renderers
      })
      await p.waitForSelector('.prizeGrid img')
      await p.waitForTimeout(220)
      await snap('choose')
      const report = await p.evaluate(() => {
        const tiles = [...document.querySelectorAll('[data-wear]')]
        const fits = tiles.map((tile) => {
          const b = tile.getBoundingClientRect()
          return (
            b.left >= 0 &&
            b.top >= 0 &&
            b.bottom <= innerHeight &&
            b.right <= innerWidth &&
            tile.clientWidth >= tile.scrollWidth &&
            tile.clientHeight >= tile.scrollHeight
          )
        })
        return { fits, amount: window.practiceRoom.game.s.players[0].cash }
      })
      assert.equal(report.fits.length, 6)
      await p.evaluate(() => window.practiceRoom.setPaused(false))
      await tap('[data-wear="26"]')
      await p.waitForSelector('[data-wear="26"]', { state: 'detached' })
      await snap('queue')
      assert.equal(await p.evaluate(() => window.practiceRoom.game.s.players[0].cash), report.amount + 1)
      console.log(size, report)
      assert.ok(report.fits.every(Boolean))
    } catch (e) {
      console.log(size, e.message.slice(0, 420))
      process.exitCode = 1
      await snap('failure')
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
