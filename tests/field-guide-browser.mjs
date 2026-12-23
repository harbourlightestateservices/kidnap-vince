import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const sizes = process.argv.slice(2)
  for (const size of sizes.length ? sizes : ['390x844', '568x320', '320x568', '1280x720']) {
    const { p, errors, tap, touch, finish, snap } = await solo(browser, size, { name: 'guide' })
    try {
      const sheet = p.locator('.handbook')
      const click = '#objectiveHelp'
      await p.waitForSelector(click)
      const side = await p.locator(click).boundingBox()
      assert.ok(side && side.height > 43 && side.width > 43, JSON.stringify(side))
      await snap('objective')
      if (touch) await tap(click)
      else {
        await p.focus(click)
        await p.keyboard.press('Enter')
      }
      await sheet.waitFor()
      const gameTime = () => p.evaluate(() => window.practiceRoom.game.now)
      const pauseTime = await gameTime()
      assert.match(await sheet.innerText(), touch ? /Hold GPS/ : /Hold E/)
      const fits = () =>
        p.evaluate(() => {
          const selectors = ['.handbook .guideHeading', '.handbook .fieldScroll', '.handbook button']
          let end = 0
          for (const s of selectors) {
            const el = document.querySelector(s)
            const { top, bottom, left, right, height } = el.getBoundingClientRect()
            if (
              top < end - 1 ||
              left < 0 ||
              right > innerWidth + 1 ||
              bottom > innerHeight ||
              height < (s.endsWith('guideHeading') ? 20 : s.endsWith('button') ? 44 : 62) ||
              el.scrollWidth > el.clientWidth + 2
            )
              return {
                s,
                top,
                end,
                bottom,
                left,
                right,
                height,
                content: el.scrollWidth,
                width: el.clientWidth,
              }
            end = bottom
          }
          return null
        })
      assert.equal(await fits(), null)
      await snap('help')
      if (touch) await tap('.handbook details:nth-of-type(2) summary')
      else {
        assert.equal(await p.evaluate(() => document.activeElement?.className), 'fieldScroll')
        await p.keyboard.press('Tab')
        await p.keyboard.press('Tab')
        await p.keyboard.press('Enter')
      }
      await p.waitForSelector('.handbook details:nth-of-type(2)[open]')
      await p.locator('.handbook details[open] li').first().scrollIntoViewIfNeeded()
      await snap('heat')
      assert.equal(await fits(), null)
      assert.equal(await gameTime(), pauseTime)
      if (touch) await tap('.handbook [data-act=close]')
      else await p.keyboard.press('Escape')
      await sheet.waitFor({ state: 'hidden' })
      if (!touch) assert.equal(await p.evaluate(() => document.activeElement?.id), 'objectiveHelp')
      await p.waitForFunction((t) => window.practiceRoom.game.now > t, pauseTime)
      await tap('.vitals [data-act=settings]')
      await tap('.settings [data-act=guide]')
      await sheet.waitFor()
      await tap('.handbook [data-act=close]')
      await sheet.waitFor({ state: 'hidden' })
      assert.deepEqual(errors, [])
      console.log('PASS', size, 'direct help + settings, correct key, details, pause, resume and layout')
    } catch (e) {
      console.log(errors)
      await snap('failed')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
