import { launch } from './solo-lab.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const out = '.tmp/startup'
const base = process.env.BASE || 'http://127.0.0.1:4765/'
assert.equal(new URL(base).hostname, '127.0.0.1')
await mkdir(out, { recursive: true })
const browser = await launch()
try {
  for (const size of process.argv.length > 2
    ? process.argv.slice(2)
    : ['390x844', '568x320', '320x568', '1280x720']) {
    const [width, height] = size.split('x').map(Number)
    const touch = width < 1000
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    })
    const shot = (tag) => p.screenshot({ path: out + '/' + size + '-' + tag + '.jpg', quality: 90 })
    const errors = []
    p.on('pageerror', (err) => {
      if (!err.stack?.includes('/@vite/client')) errors.push(err.stack?.slice(0, 260) || err.message)
    })
    await p.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype
      const read = gl.getParameter,
        ext = gl.getExtension
      gl.getExtension = function (name) {
        const value = ext.call(this, name)
        if (name.includes('texture_filter_anisotropic') && value)
          window.aniso = value.MAX_TEXTURE_MAX_ANISOTROPY_EXT
        return value
      }
      gl.getParameter = function (k) {
        if (k === 0x84ff) window.firstFilterRead ??= document.body?.dataset.screen || 'boot'
        return read.call(this, k)
      }
    })
    const gate = () => {
      let open
      const lock = new Promise((ok) => (open = ok))
      return { lock, open }
    }
    const code = gate(),
      actors = gate()
    await p.route(/\/(?:src\/main\.ts|assets\/index-[\w-]+\.js)(?:\?|$)/, async (r) => {
      await code.lock
      await r.continue()
    })
    await p.route('**/cast/*', async (r) => {
      if (!r.request().url().includes('Brandon.')) await actors.lock
      await r.continue()
    })
    p.setDefaultTimeout(22000)
    try {
      await p.goto(base, { waitUntil: 'commit' })
      await p.waitForSelector('#harbourStart', { timeout: 2600 })
      await shot('shell')
      code.open()
      await p.waitForSelector('.home')
      await p.waitForFunction(() => document.body.dataset.models === '1')
      await p.waitForSelector('#load progress')
      await shot('crew')
      assert.equal(
        await p.locator('.careerLaunch svg.crest').count(),
        1,
        'Career button needs an icon before a patch is earned',
      )
      const first = await p.evaluate(() => ({ has: !!window.aniso, when: window.firstFilterRead }))
      if (first.has)
        assert.ok(['menu', 'boot'].includes(first.when), 'Read the maximum filter before entering a 3D room')
      const pos = await p.evaluate(() => {
        const a = document.querySelector('#load progress'),
          b = a.getBoundingClientRect()
        const overlap = [...document.querySelectorAll('.home .actions,.home p,.home h1')].some((e) => {
          const q = e.getBoundingClientRect()
          return b.left < q.right && b.top < q.bottom && b.right > q.left && b.bottom > q.top
        })
        return {
          value: a.value,
          max: a.max,
          overlap,
          visible: b.width > 70 && b.top > 0 && b.bottom <= innerHeight,
        }
      })
      assert.deepEqual(pos, { value: 1, max: 6, overlap: false, visible: true })
      await p.click('[data-go=solo]')
      await p.fill('#nick', 'Sundown')
      await p.click('[data-act=enter]')
      await p.waitForSelector('#roomcode')
      await p.click('[data-act=quick]')
      await p.click('[data-act=ready]')
      await p.click('[data-act=start]')
      await p.waitForSelector('#screenRecovery progress')
      await shot('waiting')
      assert.match(await p.innerText('#screenRecovery'), /paused/i)
      actors.open()
      await p.waitForFunction(() => document.body.dataset.models === '6')
      await p.waitForSelector('#screenRecovery', { state: 'detached' })
      await p.waitForSelector('#fp #objectiveHelp')
      assert.deepEqual(errors, [])
      console.log('PASS', size, 'initial shell, 1/6, use menu while loading and solo recovery')
    } catch (e) {
      console.log(errors)
      await shot('failure')
      throw e
    } finally {
      actors.open()
      code.open()
      await p.close()
    }
  }
} finally {
  await browser.close()
}
