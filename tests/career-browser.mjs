import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const viewports = process.argv.slice(2)
  for (const size of viewports.length ? viewports : ['390x844', '1320x780', '320x568', '568x320']) {
    const { p, errors, snap, tap, click, finish } = await solo(browser, size, { name: 'career' })
    try {
      await p.evaluate(async () => {
        window.testReel = (await import('/src/reel.ts')).memories
      })
      await p.waitForFunction(() => window.testReel.length === 1)
      await p.evaluate(async () => {
        const r = window.practiceRoom,
          t = r.game.street,
          w = t.w
        const { atPlaza } = await import('/tests/plaza.ts')
        if (w.hunt) atPlaza(t)
        t.party.end(true)
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        w.join = true
        t.convoy.start()
        t.step('road')
        r.dirty = true
        r.tick()
      })
      await p.waitForFunction(() => window.testReel.length >= 2)
      await p.evaluate(async () => {
        const r = window.practiceRoom,
          g = r.game,
          s = g.s,
          w = s.world
        const { completeEvent } = await import('/server/city.ts')
        const { names } = await import('/shared/data.ts')
        for (const id of [8, 14, 6]) {
          w.stop = id
          s.order = names.slice()
          completeEvent(g.street)
        }
        s.players[0].total = 32
        s.players[0].passed = true
        s.players[0].cash = 80
        for (let i = 0; i < 3; i++) g.creditMoment(0, 'call')
        g.creditMoment(0, 'revive')
        g.creditMoment(0, 'rescue')
        s.interrupts = 2
        g.recap()
        r.dirty = true
        r.tick()
      })
      await p.waitForSelector('.recapCareer')
      await p.waitForTimeout(420)
      await snap('summary')
      await tap('[data-report=awards]')
      assert.match(await p.locator('#report-awards').innerText(), /Unlicensed locksmith/)
      await snap('awards')
      await tap('[data-report=reel]')
      await p.waitForFunction(() => document.querySelector('#report-reel img')?.naturalWidth > 40)
      await tap('[data-reel=next]')
      assert.match(await p.locator('#report-reel').innerText(), /Highlight [12] of [2-9]/i)
      await snap('reel')
      const saved = p.waitForEvent('download')
      await tap('#report-reel a')
      const photo = await saved
      assert.match(photo.suggestedFilename(), /Party-\d\d\.jpg/)
      await photo.delete()
      await tap('[data-report=crew]')
      assert.match(await p.locator('.recapCareer').innerText(), /new patches/i)
      await tap('.recapCareer')
      await p.waitForSelector('.patchGrid')
      assert.equal(await p.locator('.patch').count(), 16)
      const check = async () =>
        p.evaluate(() =>
          [
            ...document.querySelectorAll(
              '.careerRows,.careerSheet,.slotPicker,.patch,.careerSheet nav,.history li,.totals>div',
            ),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        )
      assert.ok(await check())
      await snap('patches')
      await tap('[data-pin="rescue"]')
      await p.waitForSelector('[data-pin="rescue"][aria-pressed=true]')
      await tap('[data-shelf=stats]')
      assert.ok(await check())
      assert.match(await p.locator('.totals').innerText(), /32 pts/)
      await snap('records')
      await tap('[data-shelf=history]')
      assert.equal(await p.locator('.history li').count(), 1)
      await click('close')
      await click('rematch')
      await p.waitForSelector('[data-claim].selected .crest')
      assert.equal(await p.evaluate(async () => (await import('/src/reel.ts')).memories.length), 0)
      await snap('rematch')
      await p.reload({ waitUntil: 'domcontentloaded' })
      await p.waitForFunction(() => document.body.dataset.models === '6')
      await snap('menu')
      await click('career')
      await p.waitForSelector('[data-pin=rescue][aria-pressed=true]')
      await tap('[data-profile="2"]')
      assert.equal(await p.locator('[data-pin]').count(), 0)
      await snap('empty')
      await tap('[data-profile="0"]')
      assert.ok(await check())
      await tap('[data-shelf=history]')
      assert.equal(await p.locator('.history li').count(), 1)
      await p.keyboard.press('Escape')
      await p.locator('.careerSheet').waitFor({ state: 'detached', timeout: 3000 })
      console.log('PASS', size, 'patches, records, profile isolation and rematch')
    } catch (e) {
      await snap('error')
      console.log(errors, await p.evaluate(() => document.body.innerText.slice(0, 320)))
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
