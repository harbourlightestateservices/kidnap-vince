// Run with the local --dev server at normal speed. Scenario 8 starts on
// the home leg and all movement, aiming and timing use regular controls.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:4384'
const dir = 'output/playwright/homes'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--enable-gpu',
    '--no-first-run',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
async function run(touch) {
  const landscape = touch && process.argv.includes('--landscape')
  const device = touch ? (landscape ? 'landscape' : 'phone') : 'desktop'
  const p = await browser.newPage(
    touch
      ? {
          viewport: landscape ? { width: 844, height: 390 } : { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
        }
      : { viewport: { width: 1360, height: 820 } },
  )
  const errors = []
  p.setDefaultTimeout(14000)
  p.on('pageerror', (e) => {
    // The --dev server disables Vite's hot-reload socket. Keep failures
    // on the real Colyseus connection and any application exception fatal.
    if (e.message === 'WebSocket closed without opened.' && e.stack?.includes('/@vite/client')) return
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('console', (e) => {
    if (e.type() === 'error') console.log('Chrome', e.text().slice(0, 210))
  })
  const snap = (name) => p.screenshot({ path: dir + '/' + device + '-' + name + '.jpg', quality: 89 })
  const tap = (sel) => (touch ? p.tap(sel) : p.click(sel))
  const client = touch ? await p.context().newCDPSession(p) : null
  const point = async (sel, id) => {
    const rect = await p.locator(sel).boundingBox()
    assert(rect, 'Missing ' + sel)
    return { id, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  }
  const fingers = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const approach = async () => {
    if (touch) {
      const joy = await point('#joystick', 1)
      const aim = await point('[data-role=centre]', 2)
      const quiet = await point('#aux [data-role=Space]', 3)
      await fingers('touchStart', joy, aim, quiet)
      await fingers('touchMove', { ...joy, y: joy.y - 50 }, aim, quiet)
    } else {
      await p.keyboard.press('q')
      await p.keyboard.down('Space')
      await p.keyboard.down('w')
    }
    const tracker = !touch && setInterval(() => p.keyboard.press('q').catch(() => {}), 180)
    try {
      await p.waitForFunction(
        () =>
          document.querySelector('#goal')?.innerText.includes('Stop here') ||
          document.querySelector('#quietTask:not([hidden])') ||
          document.querySelector('#fp.recovering,#homeFeedback.freeze'),
        null,
        { timeout: 11500, polling: 45 },
      )
    } finally {
      clearInterval(tracker)
      if (touch) await fingers('touchEnd')
      else {
        await p.keyboard.up('w')
        await p.keyboard.up('Space')
      }
    }
    if (touch) await tap('[data-role=centre]')
    else await p.keyboard.press('q')
  }
  async function perform(mode) {
    if (mode === 'release')
      assert((await p.locator('#quietTask svg').boundingBox())?.height >= 40, 'Release dial is too small')
    if (mode === 'sleep' || mode === 'tap') {
      if (mode === 'tap')
        await p.waitForFunction(() => document.querySelector('#quietTask.ready:not([hidden])'), null, {
          polling: 16,
        })
      if (touch) await tap('#use')
      else await p.keyboard.press('e')
    } else {
      if (touch) await fingers('touchStart', await point('#use', 1))
      else await p.keyboard.down('e')
      try {
        if (mode === 'release')
          await p.waitForFunction(() => document.querySelector('#quietTask.ready:not([hidden])'), null, {
            polling: 16,
            timeout: 3000,
          })
        else await p.waitForSelector('#quietTask', { state: 'hidden', timeout: 3000 })
      } finally {
        if (touch) await fingers('touchEnd')
        else await p.keyboard.up('e')
      }
    }
  }
  try {
    await p.goto(base + '/?scenario=8&seed=' + (touch ? 98 : 35), { waitUntil: 'domcontentloaded' })
    await p.waitForSelector('[data-go=solo]')
    await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 45000 })
    await tap('[data-go=solo]')
    await p.fill('#nick', 'Quiet')
    await tap('[data-act=enter]')
    await p.waitForSelector('#roomcode')
    if (touch) await tap('[data-claim=Vince]')
    await tap('[data-act=quick]')
    await tap('[data-act=ready]')
    await tap('[data-act=start]')
    await p.waitForSelector('#fp.bedroom')
    await p.waitForTimeout(1250)
    await snap('arrival')
    for (let j = 0; j < 14; j++) {
      await p.waitForSelector('#homeFeedback', { state: 'hidden' })
      await p.waitForSelector('#fp.recovering', { state: 'hidden' })
      if (!(await p.isVisible('#quietTask'))) await approach()
      if (await p.isVisible('#homeFeedback.freeze')) {
        await snap('freeze')
        await p.waitForSelector('#homeFeedback.freeze', { state: 'hidden' })
        continue
      }
      if (await p.isVisible('#fp.recovering')) continue
      await p.waitForSelector('#quietTask')
      const mode = await p.getAttribute('#quietTask', 'data-mode')
      console.log(device, j, mode, await p.textContent('#task'), await p.textContent('#goal'))
      await snap('task-' + j)
      if (!touch && mode === 'tap' && process.argv.includes('--loss')) {
        for (let tries = 0; tries < 20 && !(await p.isVisible('#fp.arrest')); tries++) {
          await p.waitForFunction(
            () => document.querySelector('#quietTask:not(.ready):not([hidden]),#fp.arrest'),
            null,
            { polling: 16 },
          )
          await p.keyboard.press('e')
          await p.waitForTimeout(790)
        }
        await p.waitForSelector('#fp.arrest')
        assert.match(await p.textContent('#custody small'), /woke up/)
        await p.waitForTimeout(950)
        await snap('arrest')
        assert.deepEqual(errors, [])
        return
      }
      await perform(mode)
      if (mode === 'sleep') {
        await p.waitForSelector('#fp.settling', { timeout: 2200 })
        await p.waitForTimeout(1250)
        await snap('safe')
        await p.waitForSelector('#fp.settling', { state: 'hidden', timeout: 4000 })
        assert.deepEqual(errors, [])
        return
      }
      await p.waitForTimeout(700)
      await snap('after-' + j)
    }
    assert.fail('Bedroom not reached')
  } catch (e) {
    await snap('failure').catch(() => {})
    console.log((await p.locator('body').innerText()).slice(0, 720))
    throw e
  } finally {
    await p.close()
  }
}
try {
  if (!process.argv.includes('--touch')) await run(false)
  if (!process.argv.includes('--desktop')) await run(true)
} finally {
  await browser.close()
}
