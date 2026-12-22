import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('.tmp/QA', { recursive: true })
const base = new URL(process.env.BASE || 'http://127.0.0.1:4464').origin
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
const errors = []
const host = await browser.newPage({ viewport: { width: 1360, height: 820 } })
const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
const shot = async (page, name) =>
  page.screenshot({ path: '.tmp/QA/' + name + '.jpg', quality: 86, timeout: 15000 })
for (const page of [host, guest]) {
  page.setDefaultTimeout(22000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('Chrome', m.text().slice(0, 140))
  })
  page.on('websocket', (w) => console.log('Socket', new URL(w.url()).protocol))
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window._testInvite = text
        },
      },
    }),
  )
}
const click = (page, selector) => (page === guest ? page.tap(selector) : page.click(selector))
const act = (p, a) => click(p, '[data-act="' + a + '"]')
const menu = async (p, a) => click(p, '[data-go="' + a + '"]')
const wait = (p, s) => p.locator(s).first().waitFor()
const list = async () => await (await fetch(base + '/api/lobbies')).json()
// Simulate a guest behind a stale deployment cache that cannot fetch split venue code.
const blocked = []
await guest.route(/\/(equipment|circuit)-[\w-]+\.js$/, (route) => {
  blocked.push(route.request().url())
  return route.abort()
})
try {
  await host.goto(base, { waitUntil: 'domcontentloaded' })
  await wait(host, '[data-go=host]')
  await host.waitForFunction(() => !document.querySelector('#load')?.textContent, null, { timeout: 55000 })

  await menu(host, 'host')
  await host.fill('#nick', 'Venues')
  assert.equal(await host.isChecked('#listed'), false)

  await act(host, 'enter')
  await wait(host, '#roomcode')
  const code = await host.textContent('#roomcode')
  await act(host, 'copy')
  const invite = await host.evaluate(() => window._testInvite)
  assert.equal(invite, base + '/?room=' + code)
  assert.ok(!(await list()).some((r) => r.code === code))
  await guest.goto(invite, { waitUntil: 'domcontentloaded' })
  await wait(guest, '#joincode')
  assert.equal(await guest.inputValue('#joincode'), code)
  await guest.fill('#nick', 'Bay')
  await act(guest, 'enter')
  await wait(guest, '#roomcode')
  await wait(host, '.card:has-text("Bay")')
  await wait(guest, '.card:has-text("Venues")')
  assert.notEqual(await host.getAttribute('#ui', 'data-me'), await guest.getAttribute('#ui', 'data-me'))
  await shot(host, 'Brandon-lobby')
  await act(host, 'quick')
  await act(guest, 'ready')
  await act(host, 'ready')
  await act(host, 'start')
  await wait(guest, '#use:has-text("Enter Harbour Circuit")')
  await shot(guest, 'enter-from-ride')
  await guest.tap('#use')
  for (const stop of [0, 2, 4, 6, 8]) {
    await Promise.all(
      [host, guest].map(async (page) => {
        await page.waitForFunction(
          (k) =>
            document
              .querySelector('#fp')
              ?.innerText.includes(
                [
                  'Harbour Circuit',
                  'Signal Laser Club',
                  'Timber Lanes',
                  'Gull Point Pier',
                  'The Bucking Cod',
                ][k / 2],
              ),
          stop,
          { timeout: 21000 },
        )
        await page.waitForTimeout(1800)
        await shot(page, 'check-venue' + stop + (page === guest ? 'mobile' : 'desktop'))
      }),
    )
    if (stop === 2) {
      const stick = await guest.locator('#joystick.canRun').boundingBox()
      assert.ok(stick)
      const touch = await guest.context().newCDPSession(guest)
      const drag = (type, offset = 0) =>
        touch.send('Input.dispatchTouchEvent', {
          type,
          touchPoints:
            type === 'touchEnd'
              ? []
              : [{ x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 - offset }],
        })
      await drag('touchStart')
      await drag('touchMove', 59)
      await wait(guest, '#joystick.running')
      await shot(guest, 'running')
      await drag('touchEnd')
      await guest.locator('#joystick.running').waitFor({ state: 'detached' })
    }
    console.log('Both players reached', stop)
  }
  assert.deepEqual(blocked, [])
  assert.deepEqual(errors, [])
} catch (e) {
  await Promise.allSettled([shot(guest, 'venue-fail'), shot(host, 'venue-failhost')])
  throw e
} finally {
  await browser.close()
}
