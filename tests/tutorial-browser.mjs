import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_EXE ||
    (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
  args: ['--enable-gpu', '--disable-background-timer-throttling'],
})
const base = process.env.BASE || 'http://127.0.0.1:4719/'
const out = '.tmp/tutorial'
await mkdir(out, { recursive: true })
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['1280x750', '390x844', '844x390']) {
    const [width, height] = size.split('x').map(Number),
      touch = width < 1000
    const p = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    p.setDefaultTimeout(Number(process.env.PLAYWRIGHT_LAB_TIMEOUT) || 18000)
    const errors = []
    p.on('pageerror', (e) => {
      if (!e.stack?.includes('/@vite/client')) errors.push(e.message.slice(0, 300))
    })
    const tap = (sel) => (touch ? p.tap(sel) : p.click(sel))
    const snap = (n) => p.screenshot({ path: out + '/' + size + '-' + n + '.jpg', quality: 94 })
    const page = async (n) => {
      await p.waitForSelector('#lesson[data-page="' + n + '"]', { timeout: n === 1 ? 26000 : 9900 })
      await p.waitForTimeout(380)
      await snap(n)
    }
    const cdp = await p.context().newCDPSession(p)
    async function hold(sel, code, move = false) {
      if (!touch) {
        await p.keyboard.down(code)
        return () => p.keyboard.up(code)
      }
      const r = await p.locator(sel).boundingBox()
      assert(r, 'No button ' + sel)
      const point = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
      if (move) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ ...point, y: point.y - r.height * 0.48 }],
        })
      }
      return () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    try {
      await p.goto(base, { waitUntil: 'domcontentloaded' })
      await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 28000 })
      await snap('start')
      await tap('[data-act=learn]')
      await page(0)
      const stop = await hold('#use', 'e')
      await page(1)
      await stop()
      if (touch) await tap('#use')
      else await p.keyboard.press('x')
      await page(2)
      const rest = await hold('#joystick', 'w', true)
      await p.waitForTimeout(640)
      await rest()
      await p.waitForTimeout(250)
      await snap('catch')
      const release = await hold('#use', 'e')
      await page(3)
      await release()
      if (touch) await tap('#map')
      else await p.keyboard.press('m')
      await p.waitForSelector('#atlas')
      await tap('[data-venue="10"]')
      await tap('#atlas-set')
      await page(4)
      if (touch) await tap('#use')
      else await p.keyboard.press('e')
      await page(5)
      if (touch) await tap('#use')
      else await p.keyboard.press('e')
      await p.waitForSelector('#fp.inVenue ' + (touch ? '#use' : '#action') + ':has-text("Shop")')
      await snap('pharmacy')
      if (touch) await tap('#use')
      else await p.keyboard.press('e')
      await p.waitForSelector('#roomService [data-visit="desk:buy:p32"]')
      if (touch) await tap('[data-visit="desk:buy:p32"]')
      else await p.keyboard.press('1')
      await page(6)
      if (touch) await tap('#pack')
      else await p.keyboard.press('i')
      await snap('pack')
      if (touch) await tap('#satchel button')
      else await p.keyboard.press('1')
      await page(7)
      if (!(await p.locator('[data-phone="text0"]').isVisible())) {
        if (touch) await tap('#checkin')
        else await p.keyboard.press('p')
      }
      await p.waitForSelector('[data-phone="text0"]')
      await snap('message')
      await tap('[data-phone="text0"]')
      await page(8)
      assert.equal(await p.evaluate(()=>document.activeElement?.id === 'checkin'), false,
        'After texting, Space must go back to the game and leave the phone closed')
      if (touch) await tap('#searchSpot')
      else await p.keyboard.press('r')
      await page(9)
      await p.waitForTimeout(400)
      if (touch) await tap('#use')
      else await p.keyboard.press('e')
      await p.waitForTimeout(1250)
      await snap('hiding')
      await page(10)
      await p.waitForSelector('#checkFace.timely')
      if (touch) await tap('#checkFace')
      else await p.keyboard.press('Space')
      await page(11)
      await tap('[data-lesson=play]')
      await p.waitForSelector('#nick')
      assert.equal(await p.evaluate(() => localStorage.getItem('kvs.night.solo')), null)
      assert.deepEqual(errors, [])
      console.log('PASS', size)
    } catch (e) {
      console.error(
        'FAIL',
        size,
        String(e).slice(0, 900),
        errors.slice(0, 3),
        await p.innerText('body').then((t) => t.slice(0, 425)),
      )
      await snap('fail')
      process.exitCode = 1
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
