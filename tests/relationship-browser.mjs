import assert from 'node:assert/strict'
import { solo, launch } from './solo-lab.mjs'
const browser = await launch()
try {
  for (const size of process.argv.length > 2
    ? process.argv.slice(2)
    : ['390x844', '568x320', '1240x760', '320x568']) {
    const { p, finish, touch, snap, tap } = await solo(browser, size, { name: 'relationship' })
    const open = async () => {
      if (touch) await tap('#checkin')
      else await p.keyboard.press('p')
      await p.waitForSelector('#cell:not([hidden])')
    }
    await p.waitForSelector('#checkin')
    await open()
    const focused = () =>
      p.evaluate(() => document.activeElement?.dataset.phone || document.activeElement?.id || '')
    if (!touch) {
      assert.equal(await focused(), 'close', 'Keyboard should move into the phone')
      await p.keyboard.press('Shift+Tab')
      assert.equal(await focused(), 'text2', 'Tab backwards stays inside the conversation')
      await p.keyboard.press('Tab')
      assert.equal(await focused(), 'close')
      await p.keyboard.press('Escape')
      assert.equal(await focused(), 'checkin')
      await p.keyboard.press('Enter')
      await p.waitForSelector('#cell:not([hidden])')
    }
    const button = (id) => p.locator('[data-phone=' + id + ']')
    await button('text2').waitFor()
    assert.match(await button('text1').innerText(), /\+15s until next text/i)
    assert.match(await button('text2').innerText(), /\+3 trust/i)
    await p.locator('#cell').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    await snap('choose')
    if (!touch) {
      await p.evaluate(() => {
        window.practiceRoom.game.s.world.people[0].buzz = { units: 2, spores: 0 }
      })
      await p.waitForFunction(() => document.querySelector('[data-phone=text2]').innerText.includes('×2'))
      await p.keyboard.press('Shift+Tab')
      assert.equal(await focused(), 'text2')
      await p.keyboard.press('Enter')
      await p.waitForFunction(() => !document.querySelector('[data-phone=text2]').innerText.includes('×2'))
      assert.equal(await focused(), 'text2', 'The selected reply must stay focused after the first tap')
      await p.keyboard.press('Space')
    } else await tap('[data-phone=text2]')
    await p.waitForFunction(() => window.practiceRoom.game.s.world.people[0].trust === 3)
    await p.evaluate(() => {
      const g = window.practiceRoom.game
      g.s.world.people[0].phone.last = g.now - 10500
    })
    await open()
    await p.waitForFunction(() => document.querySelector('#cell .contact')?.textContent.includes('3/5'))
    assert.match(await button('text2').innerText(), /repeat/i)
    assert.match(await button('funds').innerText(), /\$28/)
    await button('funds').scrollIntoViewIfNeeded()
    await snap('trusted')
    await tap('[data-phone=funds]')
    await p.waitForFunction(() => window.practiceRoom.game.s.world.people[0].phone.asking)
    await snap('asking')
    console.log('PASS', size, 'alternate replies, trust and genuine money call')
    await finish()
  }
} finally {
  await browser.close()
}
