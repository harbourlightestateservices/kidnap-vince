// Gallery uses an ordinary web URL and does not need a game session.
import { launch } from './solo-lab.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await launch()
const root = new URL(process.env.BASE || 'http://127.0.0.1:4732/')
const base = new URL(process.env.GALLERY_PATH || '/screenshots/', root)
const out = '.tmp/phone-gallery/'
await mkdir(out, { recursive: true })
try {
  for (const size of (process.argv[2] || '390x844,1360x810,320x568,844x390').split(',')) {
    const [width, height] = size.split('x').map(Number),
      mobile = width < 1000
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      acceptDownloads: true,
    })
    const errors = []
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()])
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(14000)
    const act = (s) => (mobile ? p.tap(s) : p.click(s))
    const snap = (name) => p.screenshot({ path: out + size + '-' + name + '.jpg', quality: 91 })
    const ready = () => p.waitForFunction(() => document.querySelector('#picture')?.naturalWidth > 0)
    const fits = async () =>
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    try {
      const res = await p.goto(base.href, { waitUntil: 'domcontentloaded', timeout: 45000 })
      assert.equal(res.status(), 200)
      await p.waitForSelector('.frame')
      assert.equal(await p.locator('.frame').count(), 310)
      await p.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.querySelectorAll('.cover img,.frame:first-child img')]
            .slice(0, 4)
            .map((i) => i.decode()),
        )
      })
      await fits()
      await snap('all')
      const n = await p.evaluate(
        () => performance.getEntriesByType('resource').filter((r) => r.name.includes('/frames/')).length,
      )
      assert(n < 85, 'Eager images ' + n)
      await p.selectOption('#album', 'sunset-court')
      assert.equal(await p.locator('.frame').count(), 11)
      await act('.frame[data-id="067"]')
      await ready()
      assert(p.url().endsWith('#shot-067'))
      if (mobile) {
        const c = await p.context().newCDPSession(p)
        const move = async (type, x) =>
          c.send('Input.dispatchTouchEvent', {
            type: 'touch' + type,
            touchPoints: type === 'End' ? [] : [{ x, y: Math.round(height * 0.5), id: 1 }],
          })
        await move('Start', width * 0.74)
        for (const u of [0.62, 0.5, 0.38, 0.26]) await move('Move', width * u)
        await move('End', 0)
      } else await p.keyboard.press('ArrowRight')
      await p.waitForURL('**#shot-068')
      await ready()
      await snap('view')
      await act('.prev')
      await p.waitForURL('**#shot-067')
      await act('#close')
      await p.waitForSelector('#viewer', { state: 'hidden' })
      assert(!p.url().includes('#shot'))
      assert.equal(await p.locator('.frame').count(), 11)
      await p.selectOption('#album', 'phone-layouts')
      await p.waitForTimeout(330)
      await snap('portrait')
      await fits()
      await p.fill('#filter', 'zzzunavailable')
      await p.waitForSelector('#empty')
      await act('#clear')
      await p.fill('#filter', 'wingsuit')
      assert((await p.locator('.frame').count()) >= 3)
      await (mobile ? p.locator('.frame').first().tap() : p.locator('.frame').first().click())
      await ready()
      const url = p.url()
      await p.reload()
      await p.waitForSelector('dialog[open]')
      await ready()
      assert.equal(p.url(), url)
      await p.keyboard.press('Escape')
      await p.waitForSelector('dialog', { state: 'hidden' })
      assert.deepEqual(errors, [])
      console.log(
        size,
        '310 frames, preview requests',
        n,
        'section / search / viewer / direct URL / close passed',
      )
    } catch (error) {
      console.log(size, p.url(), errors.slice(0, 6))
      await snap('error')
      throw error
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
