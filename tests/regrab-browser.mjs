// Use the real two-second head start. Leaving Grab held should not require
// a second click or a second finger once Vince becomes eligible again.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'
const browser = await launch()
try {
  for (const size of (process.argv[2] || '1360x810,390x844,568x320').split(',')) {
    const { p, touch, snap, finish } = await solo(browser, size, { name: 'regrab' })
    try {
      await p.evaluate(async () => {
        const { atPlaza } = await import('/tests/plaza.ts')
        const r = window.practiceRoom,
          g = r.game,
          t = g.street,
          w = t.w
        atPlaza(t)
        const a = w.people[0],
          v = w.people[5]
        Object.assign(a, { x: v.x, z: v.z + 1.15, yaw: 0, pitch: 0, speed: 0, stamp: 0 })
        t.party.grab(0)
        t.party.escape()
        window.grabState = () => [t.now, w.chase?.immune, w.chase?.holder]
        r.dirty = true
      })
      await p.waitForFunction(() => document.getElementById('goal').textContent.includes('Grab in'))
      const action = await p.innerText('#fp')
      assert(!action.includes('grab Vince'), action)
      let cdp
      if (touch) {
        const button = p.locator('#use')
        assert.match(await button.innerText(), /Track · [12]s/)
        const rect = await button.boundingBox()
        cdp = await p.context().newCDPSession(p)
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ id: 1, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }],
        })
      } else {
        await p.keyboard.down('q')
        await p.keyboard.down('e')
      }
      const [now, immune, holder] = await p.evaluate(() => window.grabState())
      assert(now < immune)
      assert.equal(holder, -1)
      await snap('countdown')
      assert.doesNotMatch(await p.innerText('#fp'), /hold to grab Vince/i)
      await p.waitForFunction(() => window.grabState()[2] === 0, null, { timeout: 3600 })
      const [again] = await p.evaluate(() => window.grabState())
      assert(again >= immune)
      await p.locator('#struggle').waitFor({ timeout: 2400 })
      await snap('grab')
      if (touch) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await cdp.detach()
      } else {
        await p.keyboard.up('e')
        await p.keyboard.up('q')
      }
      console.log(size, 'Held through recovery. New grab after', again - immune, 'ms')
    } catch (e) {
      await snap('failure')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
