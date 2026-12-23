import { chromium, firefox, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const root = process.env.BASE || 'http://127.0.0.1:4760/'
const dir = '.tmp/mobile-qa'
await mkdir(dir, { recursive: true })
const list = { chromium, firefox, webkit }
for (const engine of (process.argv[2] || 'chromium,webkit,firefox').split(',')) {
  const isChrome = engine === 'chromium'
  const b = await list[engine].launch({
    headless: true,
    timeout: 90000,
    ...(isChrome
      ? {
          executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
          args: ['--enable-gpu'],
        }
      : {}),
  })
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: engine !== 'firefox',
    deviceScaleFactor: 2,
  })
  p.setDefaultTimeout(45000)
  const errors = []
  p.on('pageerror', (e) => {
    if (!e.stack?.includes('/@vite/client')) {
      errors.push(e.message)
      console.log('pageerror', e.message.slice(0, 170))
    }
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('log', m.text().slice(0, 110))
  })
  const tap = (sel) =>
    p
      .locator(sel + ':visible')
      .first()
      .tap()
  const act = (key) => tap('[data-act="' + key + '"]')
  const frame = async (name) => {
    await p.waitForTimeout(500)
    const rects = await p.evaluate(() => {
      const c = document.querySelector('canvas#world')
      const area = document.body.getBoundingClientRect()
      return {
        w: c?.width,
        h: c?.height,
        overflow: Math.round(area.width - innerWidth),
        ctx: !!c?.getContext('webgl2'),
      }
    })
    assert(rects.w > 1 && rects.h > 1 && rects.ctx && rects.overflow <= 1, JSON.stringify(rects))
    await p.screenshot({
      path: dir + '/' + engine + '-' + name + '.jpg',
      type: 'jpeg',
      quality: 86,
      scale: 'css',
    })
    console.log(engine, name, JSON.stringify(rects))
  }
  try {
    await p.addInitScript((blocked) => {
      if (blocked) {
        for (const key of ['localStorage', 'sessionStorage'])
          Object.defineProperty(window, key, {
            get() {
              throw new DOMException('Storage is disabled', 'SecurityError')
            },
          })
      } else sessionStorage.setItem('kvs.join', 'invalid JSON')
    }, process.env.BLOCKED === '1')
    await p.goto(root, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 65000 })
    await frame('menu')
    await tap('[data-go=solo]')
    await p.fill('#nick', 'Harbour')
    await act('enter')
    await p.waitForSelector('#roomcode')
    await act('activities')
    await tap('[data-try="10"]')
    await p.waitForSelector('#festival header strong')
    await p.waitForTimeout(1200)
    await frame('poker')
    await act('settings')
    await act('moreActivities')
    await tap('[data-activities="1"]')
    await tap('[data-try="63"]')
    await p.waitForSelector('.sportCamera')
    await p.waitForTimeout(3500)
    await frame('skate')
    await tap('.sportCamera')
    await p.setViewportSize({ width: 844, height: 390 })
    await frame('camera')
    await act('settings')
    await act('moreActivities')
    await tap('[data-try="13"]')
    await p.waitForSelector('#festival header strong')
    await frame('golf')
    await act('settings')
    await act('leave')
    await p.waitForSelector('[data-go=solo]')
    assert.deepEqual(errors, [])
    console.log(engine, b.version(), 'passed')
  } catch (e) {
    console.log(
      'last',
      await p
        .locator('body')
        .innerText()
        .then((s) => s.slice(0, 320))
        .catch(() => ''),
      errors.slice(0, 3),
    )
    await p.screenshot({ path: dir + '/' + engine + '-error.jpg', timeout: 12000 }).catch(() => {})
    throw e
  } finally {
    await b.close()
  }
}
