// A slow click may straddle several authoritative snapshots. Keep the name
// beneath a pointer stable when neither the contact nor action has changed.
import { webkit } from 'playwright'
import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = process.argv.includes('--webkit') ? await webkit.launch({ headless: true }) : await launch()
const sizes = process.argv.filter((t) => /^\d+x\d+$/.test(t))
try {
  for (const size of sizes.length ? sizes : ['1280x760', '390x844']) {
    const [width, height] = size.split('x').map(Number),
      touch = width < 1000
    const p = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    const hit = (selector) => (touch ? p.tap(selector) : p.click(selector))
    p.setDefaultTimeout(30000)
    await p.addInitScript(() =>
      localStorage.setItem('kvs.settings', JSON.stringify({ motion: true, low: true, muted: true })),
    )
    await p.goto((process.env.BASE ?? 'http://127.0.0.1:4765/') + '?seed=217', {
      waitUntil: 'domcontentloaded',
    })
    await p.waitForFunction(()=>document.body.dataset.models==='6')
    await hit('[data-go=solo]')
    await p.fill('#nick', 'Murray')
    await hit('[data-act=enter]')
    await p.waitForSelector('#roomcode')
    await hit('[data-act=quick]')
    await hit('[data-act=ready]')
    await hit('[data-act=start]')
    await p.waitForSelector('#checkin')
    await p.evaluate(() => {
      const key = document.getElementById('checkin')
      window.actionLabel = key.querySelector('strong').firstChild
      window.moved = 0
      window.missing = []
      window.audit = []
      for (const what of ['pointerdown', 'pointerup', 'click', 'game-panel'])
        document.addEventListener(
          what,
          (e) => {
            window.audit.push([e.type, e.target.closest?.('button')?.id ?? e.detail])
          },
          true,
        )
      new MutationObserver((ms) => {
        window.moved += ms.filter((m) => m.type === 'childList').length
      }).observe(key, { subtree: true, childList: true })
    })
    for (let i = 0; i < 5; i++) {
      if (i % 2 === 1) {
        await hit('#pack')
        await p.waitForSelector('#contents')
        await hit('#closePack')
        await p.waitForSelector('#contents', { state: 'hidden' })
      }
      if (!touch) await p.click('#checkin', { delay: 70 + 48 * i })
      else await hit('#checkin')
      try {
        await p.waitForSelector('#cell', { timeout: 2200 })
      } catch {
        console.error(size, 'Press', i, await p.evaluate(() => window.audit.slice(-12)))
        throw Error('Phone did not open')
      }
      await hit('#cell [data-phone=close]')
      await p.waitForSelector('#cell', { state: 'hidden' })
    }
    const result = await p.evaluate(() => ({
      changed: !window.actionLabel.isConnected,
      mutations: window.moved,
    }))
    console.log(size, 'five open/close cycles', result)
    assert.equal(result.changed, false)
    assert.equal(result.mutations, 0)
    await p.close()
  }
} finally {
  await browser.close()
}
