// Exercise real browser controls against the actual in-process game. The
// fixture uses Vite's dev module graph. No debug surface ships to players.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function launch() {
  return chromium.launch({
    executablePath:
      process.env.CHROME_EXE ||
      (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: [
      '--enable-gpu',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  })
}
export async function solo(browser, size = '390x844', options = {}) {
  const [width, height] = size.split('x').map(Number),
    touch = options.touch ?? width < 1000
  const p = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
  await p.addInitScript(()=>performance.setResourceTimingBufferSize(3000))
  p.setDefaultTimeout(Number(process.env.PLAYWRIGHT_LAB_TIMEOUT) || 15000)
  const errors = [],
    out = '.tmp/' + (options.name ?? 'city-lab')
  await mkdir(out, { recursive: true })
  p.on('pageerror', (e) => {
    if (!e.stack?.includes('/@vite/client')) errors.push(e.stack.slice(0, 480))
  })
  const tap = (sel) => (touch ? p.tap(sel) : p.click(sel))
  const click = (act) => tap('[data-act="' + act + '"]')
  const snap = (name) => p.screenshot({ path: out + '/' + size + '-' + name + '.jpg', quality: 92 })
  const load = async () => {
    const root = process.env.BASE || 'http://127.0.0.1:4721/'
    await p.goto(root + '?seed=' + (options.seed ?? 112), { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.dataset.models === '6')
    await p.evaluate(async () => {
      const original = performance
        .getEntriesByType('resource')
        .find((a) => a.name.includes('/src/localRoom.ts'))
      const { LocalRoom } = await import(original?.name ?? '/src/localRoom.ts')
      const init = LocalRoom.prototype.onMessage
      LocalRoom.prototype.onMessage = function (type, f) {
        window.practiceRoom = this
        return init.call(this, type, f)
      }
    })
    await tap('[data-go=solo]')
    await p.fill('#nick', 'Harbour')
    await click('enter')
    await p.waitForSelector('#roomcode')
    assert.ok(await p.evaluate(() => !!window.practiceRoom))
    await tap('[data-night="' + (options.length ?? 11) + '"]')
    await p.waitForSelector('[data-night="' + (options.length ?? 11) + '"][aria-pressed=true]')
    if (options.who) {
      const target = '[data-claim="'+options.who+'"]'
      if (!await p.locator(target + '.selected').count()) await tap(target)
      await p.waitForSelector(target + '.selected')
    }
    if (options.quick !== false) await click('quick')
    if (options.ride!==undefined) {
      await p.selectOption('#quickride',String(options.ride))
      await p.waitForFunction(ride=>window.practiceRoom.game.s.ride===ride,options.ride)
    }
    await click('ready')
    await click('start')
    await p.waitForSelector(options.quick === false ? '.ballot' : '#fp')
  }
  const finish = async () => {
    await p.close()
    assert.deepEqual(errors, [])
  }
  try {
    await load()
  } catch (e) {
    console.log(errors)
    await snap('open-fail')
    await p.close()
    throw e
  }
  return { p, errors, tap, click, snap, finish, touch }
}
