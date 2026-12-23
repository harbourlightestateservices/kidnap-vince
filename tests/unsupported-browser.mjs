// If a phone refuses WebGL, stay out of the room until the renderer works.
import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const base = process.env.BASE || 'http://127.0.0.1:4765/'
assert.equal(new URL(base).hostname, '127.0.0.1')
const out = '.tmp/startup'
await mkdir(out, { recursive: true })
const browser = await launch()
try {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const p = await context.newPage()
  const errors = []
  p.on('pageerror', (e) => {
    if (!e.stack?.includes('/@vite/client')) errors.push(e.stack || e.message)
  })
  await p.addInitScript(() => {
    if (sessionStorage.getItem('restoreRenderer')) return
    sessionStorage.setItem('restoreRenderer', '1')
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (k, ...params) {
      if (k.includes('webgl')) return null
      return get.call(this, k, ...params)
    }
  })
  p.setDefaultTimeout(12000)
  await p.goto(base + '?room=HARBOR', { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('#graphicsHelp', { timeout: 5000 })
  assert.ok(
    await p
      .locator('#graphicsHelp')
      .getByText(/WebGL 2/)
      .count(),
  )
  assert.equal(await p.locator('#entry, #fp, .home').count(), 0)
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height })
    for (const el of await p.locator('#graphicsHelp button').all()) {
      await el.scrollIntoViewIfNeeded()
      assert.ok(
        await el.evaluate((b) => {
          const r = b.getBoundingClientRect()
          return (
            b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) &&
            r.height >= 42 &&
            r.right <= innerWidth
          )
        }),
      )
    }
    await p.screenshot({ path: out + '/' + width + 'x' + height + '-graphics.jpg', quality: 90 })
  }
  await p.getByRole('button', { name: 'Copy link' }).click()
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), base + '?room=HARBOR')
  await p.getByRole('button', { name: 'Try again' }).click()
  await p.waitForSelector('#entry')
  assert.equal(await p.locator('#graphicsHelp').count(), 0)
  assert.deepEqual(errors, [])
  console.log('PASS no WebGL, recovery instructions, preserving a room invite and returning to Join')
  await context.close()
} finally {
  await browser.close()
}
