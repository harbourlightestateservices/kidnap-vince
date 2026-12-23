import { launch } from './solo-lab.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await launch()
// Only use a fresh private solo run, with no server hooks or staged actors.
const out = '.tmp/' + (process.env.STREET_OUT || 'hello')
const seed = process.env.STREET_SEED || '112'
await mkdir(out, { recursive: true })
try {
  for (const size of process.argv.length > 2 ? process.argv.slice(2) : ['390x844', '1180x675']) {
    const [width, height] = size.split('x').map(Number)
    const touch = width <= 840,
      errors = []
    const p = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    p.setDefaultTimeout(16000)
    p.on('pageerror', (e) => {
      // Vite HMR is disabled by the dev proxy. Keep all actual game errors.
      if (e.message === 'WebSocket closed without opened.' && e.stack?.includes('/@vite/client')) return
      errors.push(e.stack || e.message)
    })
    const snap = (label) => p.screenshot({ path: out + '/' + size + '-' + label + '.jpg', quality: 93 })
    const hit = (sel) => (touch ? p.tap(sel) : p.click(sel))
    const act = (k) => hit('[data-act="' + k + '"]:visible')
    const read = () =>
      p
        .locator('body')
        .innerText()
        .then((s) => s.replace(/\n/g, ' ').slice(0, 500))
    try {
      await p.goto((process.env.BASE || 'http://127.0.0.1:4765/') + '?seed=' + seed, {
        waitUntil: 'domcontentloaded',
        timeout: 45000,
      })
      await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 46000 })
      await hit('[data-go=solo]')
      await p.fill('#nick', 'Harbour')
      await act('enter')
      await hit('[data-claim=Vince]')
      await p.locator('[data-claim=Vince].selected').waitFor()
      await hit('[data-night="3"]')
      await act('quick')
      await act('ready')
      await act('start')
      await p.waitForSelector('#fp')
      await p.waitForTimeout(600)
      await snap('start')
      console.log(size, await read())
      let active = p
        .locator(
          (touch ? '#use' : '#action') + ':visible:has-text("Talk to"), [data-role="local:chat"]:visible',
        )
        .first()
      await active.waitFor({ timeout: 17000 })
      await snap('talk')
      if (touch) await active.tap()
      else await p.keyboard.press((await active.getAttribute('data-role')) ? 'y' : 'e')
      await p.locator('#streetDesk').waitFor({ timeout: 4000 })
      const pick = p.locator('[data-buy^="social:pick:"]')
      await p.waitForTimeout(770)
      await snap('options')
      await pick.waitFor({ timeout: 2300 })
      console.log(size, 'picking', await p.locator('#deskTitle').innerText())
      if (touch) await pick.tap()
      else await p.keyboard.press((await pick.locator('kbd').textContent()).trim())
      await p.waitForFunction(
        () => /Found \$\d+|called SWAT|SWAT!|[+]15 Group Sus/i.test(document.body.innerText),
        null,
        { timeout: 2500 },
      )
      const raid = await p.locator('#raid').isVisible()
      if (raid) {
        assert(
          !/lost them/i.test(await p.locator('#raid').innerText()),
          'On foot marked safe as soon as SWAT arrived',
        )
      }
      if (!raid) await p.waitForTimeout(470)
      await snap('response')
      if (raid) {
        await p.waitForFunction(() => /SWAT searching/i.test(document.body.innerText), null, {
          timeout: 13500,
        })
        await p.waitForTimeout(540)
        await snap('patrol')
        assert(!/lost them/i.test(await p.locator('#raid').innerText()))
      }
      console.log(size, await read())
      assert.deepEqual(errors, [])
    } catch (e) {
      console.log(await read(), errors)
      await snap('fail')
      throw e
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
