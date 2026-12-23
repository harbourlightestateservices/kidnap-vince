// Run with the Vite preview or public deployment. No test hooks.
import { launch } from './solo-lab.mjs'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const site = new URL('/screenshots/', process.env.BASE || 'http://127.0.0.1:4760')
const groups = JSON.parse(await readFile('public/screenshots/album.json', 'utf8'))
const total = groups.flatMap((group) => group.items).length
const dir = '.tmp/public-album'
await mkdir(dir, { recursive: true })
const browser = await launch()
try {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1360, 800],
  ]) {
    const touch = width < 1000
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const hit = (s) => (touch ? p.tap(s) : p.click(s))
    await p.goto(site.href + '?collection=the-eleven-competitions', { waitUntil: 'domcontentloaded' })
    await p.waitForSelector('.frame')
    assert.equal(Number(await p.innerText('#total')), total)
    assert.equal(await p.locator('.frame').count(), 15)
    await hit('.frame[data-id="510"]')
    await p.waitForFunction(() => document.querySelector('#picture')?.naturalWidth > 0)
    assert.match(p.url(), /#shot-510$/)
    assert.match(await p.getAttribute('#download', 'download'), /510-harbour-circuit-grid-lights/)
    if (touch) {
      const r = await p.locator('#stage').boundingBox(),
        session = await p.context().newCDPSession(p)
      for (const [type, f] of [
        ['touchStart', 0.65],
        ['touchMove', 0.5],
        ['touchMove', 0.34],
        ['touchEnd', 0],
      ])
        await session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: f ? [{ id: 4, x: r.x + f * r.width, y: r.y + r.height * 0.51 }] : [],
        })
    } else await p.keyboard.press('ArrowRight')
    await p.waitForFunction(
      () => location.hash === '#shot-511' && document.querySelector('#picture').naturalWidth > 0,
    )
    await p.screenshot({ path: dir + '/' + width + '-viewer.jpg', quality: 90 })
    await hit('#close')
    await p.waitForSelector('#viewer', { state: 'hidden' })
    await p.fill('#filter', 'bumper karts')
    await p.waitForFunction(() => document.querySelectorAll('button.frame').length === 1)
    await hit('button.frame')
    await p.waitForFunction(
      () => location.hash === '#shot-524' && document.querySelector('#picture').naturalWidth > 0,
    )
    assert.equal(await p.locator('#picture').evaluate((el) => el.naturalWidth), 1360)
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    await p.goto(site.href + '?q=skate#shot-401', { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(
      () =>
        document.querySelector('#picture')?.src.endsWith('/401.webp') &&
        document.querySelector('#picture').naturalWidth === 390,
    )
    assert.deepEqual(errors, [])
    console.log(width, total, 'older bookmark, new album, search, swipe or keyboard, download link')
    await p.close()
  }
} finally {
  await browser.close()
}
