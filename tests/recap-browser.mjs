// Complete the actual morning, photo, recap, download and rematch cycle.
import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const sizes = process.argv.slice(2)
  for (const size of sizes.length ? sizes : ['1320x780', '390x844', '568x320', '320x568']) {
    const { p, errors, finish, snap, tap } = await solo(browser, size, { name: 'recap' })
    const result = async (home) =>
      p.evaluate(async (home) => {
        const r = window.practiceRoom,
          g = r.game,
          s = g.s,
          w = g.street.w
        const { completeEvent } = await import('/server/city.ts')
        const { names } = await import('/shared/data.ts')
        for (const [i, id] of [10, 12, 4, 6, 8, 14, 11, 2, 0, 13, 15].entries()) {
          w.stop = id
          s.order = names.slice(i % 6).concat(names.slice(0, i % 6))
          completeEvent(g.street)
        }
        for (const [i, a] of s.players.entries()) {
          a.total = [47, 39, 18, 25, 47, 55][i]
          a.passed = home > 0 && (i === 5 || i < home - 1)
          a.caught = a.passed ? '' : i === 3 ? 'Road pursuit' : 'Woke the baby'
          a.gear = i % 2 ? [1, 4] : [3]
        }
        s.first = home === 6 ? '' : 'Cameron'
        s.interrupts = 9
        delete w.hunt
        delete w.chase
        g.morning()
        if (s.phase === 'MORNING') g.advance(s.end + 1)
        r.dirty = true
        r.tick()
      }, home)
    try {
      await result(size === '1320x780' ? 6 : size === '568x320' ? 2 : 4)
      await p.locator('[data-screen=WEDDING]').waitFor()
      await p.waitForTimeout(850)
      await snap('couple')
      await tap('#pose-1')
      await p.locator('#pose-1[aria-pressed=true]').waitFor({timeout:3000})
      await p.keyboard.press('3')
      await p.locator('#pose-2[aria-pressed=true]').waitFor({timeout:3000})
      await p.waitForTimeout(1750)
      await snap('wedding')
      assert.equal(await p.locator('.finaleTitle').count(), 1)
      assert.doesNotMatch(await p.locator('#ui').innerText(), /EVENT 1 \/ 5|STANDOUT/i)
      assert.match(await p.locator('.finaleTitle').innerText(), /11.*11/i)
      await p.evaluate(() => {
        const r = window.practiceRoom
        r.game.advance(r.game.s.end + 1)
        r.dirty = true
        r.tick()
      })
      await p.locator('.recap .standRow').first().waitFor()
      await p.waitForTimeout(450)
      await snap('result')
      assert.equal(await p.locator('.standRow').count(), 6)
      assert.equal(await p.locator('.standRow').first().locator('b').innerText(), 'Vince')
      const check = async () =>
        p.evaluate(() => {
          const el = document.querySelector('.recap')
          return [
            el.scrollWidth - el.clientWidth,
            el.getBoundingClientRect().top,
            Math.max(
              ...[...el.querySelectorAll('button:not([hidden])')].map((b) => b.getBoundingClientRect().right),
            ) - innerWidth,
            ...[...el.querySelectorAll('.standRow,.reportLine')].map((q) => q.scrollWidth - q.clientWidth),
          ]
        })
      const rects = await check()
      assert(rects[1] >= 0 && rects.every((n, i) => i === 1 || n < 2), JSON.stringify(rects))
      await tap('[data-report="events"]')
      await snap('events')
      assert.equal(await p.locator('details.reportLine').count(), 11)
      await tap('.reportLine:last-child summary')
      assert.match(await p.locator('.reportLine:last-child').innerText(), /Brandon/)
      await tap('[data-report="crew"]')
      await tap('.recap [data-act="photo"]')
      await p.locator('.photoView img').waitFor()
      await snap('photo')
      await tap('.photoView [data-act="close"]')
      for (const end of ['passed', 'caught']) {
        if (end === 'caught') {
          await result(0)
          await p.locator('.recap h1:has-text("Nobody")').waitFor()
          await snap(end)
        }
        const pending = p.waitForEvent('download')
        await tap('.recap [data-act="souvenir"]')
        const download = await pending
        assert.equal(download.suggestedFilename(), 'bachelor-party.jpg')
        await download.saveAs('.tmp/recap/' + size + '-' + end + '.jpg')
        await download.delete()
      }
      await tap('[data-act="rematch"]')
      await p.locator('#roomcode').waitFor()
      console.log('PASS', size, 'photo, results, ranks, two postcards, rematch')
    } catch (e) {
      await snap('error')
      console.log(errors, await p.evaluate(() => document.body.innerText.slice(0, 455)))
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
