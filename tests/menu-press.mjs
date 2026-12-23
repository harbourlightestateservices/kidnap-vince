import { launch } from './solo-lab.mjs'
import { webkit } from 'playwright'
import assert from 'node:assert/strict'
const w = process.argv.includes('--webkit')
const b = w ? await webkit.launch({ headless: true }) : await launch()
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 670 }, reducedMotion: 'reduce' })
  const base = process.env.BASE ?? 'http://127.0.0.1:4765/'
  p.setDefaultTimeout(45000)
  let go
  const gate = new Promise((resolve) => {
    go = resolve
  })
  await p.route('**/cast/*', async (r) => {
    await gate
    await r.continue()
  })
  await p.goto(base, { waitUntil: 'domcontentloaded' })
  const btn = p.locator('[data-go=solo]')
  await btn.waitFor()
  assert.ok(await p.isVisible('#load'))
  const centre = await btn.boundingBox()
  await p.mouse.move(centre.x + centre.width * 0.5, centre.y + centre.height * 0.5)
  await p.mouse.down()
  await p.evaluate(() => {
    window.downTarget = document.querySelector('[data-go=solo]')
  })
  go()
  await p.waitForFunction(() => document.body.dataset.models === '6')
  await p.waitForSelector('#load', { state: 'hidden' })
  await p.mouse.up()
  const result = await p.evaluate(() => ({
    mounted: window.downTarget.isConnected,
    entry: !!document.getElementById('nick'),
  }))
  console.log(w ? 'WebKit' : 'Chrome', result)
  assert.deepEqual(
    result,
    { mounted: false, entry: true },
    'Loading replaced a menu button during a single mouse press',
  )
} finally {
  await b.close()
}
