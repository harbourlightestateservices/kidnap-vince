import { launch } from './solo-lab.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await launch()
// A fresh solo run, or join as Vince on a second browser in an unlisted
// lobby (STREET_PRIVATE=1). No developer hooks or staged pedestrians.
const online = process.env.STREET_PRIVATE === '1'
const out = '.tmp/' + (process.env.STREET_OUT || 'hello')
const seed = process.env.STREET_SEED || '112'
await mkdir(out, { recursive: true })
try {
  for (const size of process.argv.length > 2 ? process.argv.slice(2) : ['390x844', '1180x675']) {
    const [width, height] = size.split('x').map(Number)
    const touch = width <= 840,
      errors = []
    const p = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    const driver = online ? await browser.newPage({ viewport: { width: 950, height: 570 } }) : null
    p.setDefaultTimeout(online ? 60000 : 16000)
    const report = (e) => {
      // Vite HMR is disabled by the dev proxy. Keep all actual game errors.
      if (e.message === 'WebSocket closed without opened.' && e.stack?.includes('/@vite/client')) return
      errors.push(e.stack || e.message)
    }
    p.on('pageerror', report)
    const snap = (label) => p.screenshot({ path: out + '/' + size + '-' + label + '.jpg', quality: 93 })
    const hit = (sel) => (touch ? p.tap(sel) : p.click(sel))
    const act = (k) => hit('[data-act="' + k + '"]:visible')
    const read = () =>
      p
        .locator('body')
        .innerText()
        .then((s) => s.replace(/\n/g, ' ').slice(0, 500))
    try {
      const url = new URL(process.env.BASE || 'http://127.0.0.1:4765/')
      if (driver) {
        driver.setDefaultTimeout(60000)
        driver.on('pageerror', report)
        await driver.goto(url.href, { waitUntil: 'domcontentloaded' })
        await driver.waitForFunction(() => document.body.dataset.models === '6')
        await driver.click('[data-go=host]')
        await driver.fill('#nick', 'Bay')
        assert.equal(await driver.isChecked('#listed'), false)
        await driver.click('[data-act=enter]')
        await driver.waitForSelector('#roomcode')
        url.searchParams.set('room', await driver.textContent('#roomcode'))
      } else url.searchParams.set('seed', seed)
      await p.goto(url.href, {
        waitUntil: 'domcontentloaded',
        timeout: 45000,
      })
      await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 46000 })
      if (!driver) await hit('[data-go=solo]')
      else assert.equal(await p.inputValue('#joincode'), url.searchParams.get('room'))
      await p.fill('#nick', 'Harbour')
      await act('enter')
      await hit('[data-claim=Vince]')
      await p.locator('[data-claim=Vince].selected').waitFor()
      const set = async (s) => (driver ? driver.click(s) : hit(s))
      await set('[data-night="3"]')
      await set('[data-act=quick]')
      await p.waitForSelector('#quickride')
      await act('ready')
      if (driver) await driver.click('[data-act=ready]')
      await set('[data-act=start]')
      await p.waitForSelector('#fp')
      if (driver) {
        await driver.waitForSelector('#fp')
        assert.equal(await p.getAttribute('#ui', 'data-me'), 'Vince')
        assert.equal(await driver.getAttribute('#ui', 'data-me'), 'Brandon')
      }
      await p.waitForTimeout(600)
      await snap('start')
      console.log(size, await read())
      const active = p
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
      if (driver) {
        // A caught attempt triggers an alert in the driver's view too.
        if (raid) await driver.waitForSelector('#raid', { timeout: 3800 })
        assert.equal(await driver.locator('#streetDesk').isVisible(), false)
        await driver.screenshot({ path: out + '/' + size + '-driver.jpg', quality: 87 })
        console.log('Private game, independent dialogue and driver state OK', raid ? 'caught' : 'lift')
      }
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
      if (driver) {
        for (const view of [p, driver]) {
          if (!(await view.locator('[data-act=settings]:visible').count())) continue
          try {
            await view.locator('[data-act=settings]:visible').first().click({ timeout: 2300 })
            await view.click('[data-act=leave]', { timeout: 2300 })
          } catch {
            /* an interrupted run may still have the dialogue open */
          }
        }
        await driver.close()
      }
      await p.close()
    }
  }
} finally {
  await browser.close()
}
