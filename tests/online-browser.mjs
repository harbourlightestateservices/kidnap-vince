import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('.tmp/QA', { recursive: true })
const privateOnly = process.env.PRIVATE_ONLY === '1'
const base = new URL(process.env.BASE || 'http://127.0.0.1:4382').origin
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
  page.setDefaultTimeout(privateOnly ? 60000 : 22000)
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
const leave = async (p) => {
  await act(p, 'settings')
  await act(p, 'leave')
  await wait(p, '[data-go=host]')
}
const list = async () => await (await fetch(base + '/api/lobbies')).json()
try {
  await host.goto(base, { waitUntil: 'domcontentloaded' })
  await wait(host, '[data-go=host]')
  await host.waitForFunction(() => !document.querySelector('#load')?.textContent, null, { timeout: 55000 })
  await shot(host, 'online-home')
  await menu(host, 'host')
  await host.fill('#nick', 'Harbour')
  assert.equal(await host.isChecked('#listed'), false)
  await shot(host, 'online-host')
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
  await wait(guest, '.card:has-text("Harbour")')
  assert.notEqual(await host.getAttribute('#ui', 'data-me'), await guest.getAttribute('#ui', 'data-me'))
  await shot(guest, 'online-invite')
  console.log('Private invite and different player seats passed')
  if (!privateOnly) {
    await leave(guest)
    await leave(host)
    await menu(host, 'host')
    await host.check('#listed')
    await act(host, 'enter')
    await wait(host, '#roomcode')
    const pub = await host.textContent('#roomcode')
    assert.ok((await list()).some((r) => r.code === pub))
    await shot(host, 'online-lobby')
    await menu(guest, 'join')
    const row = '[data-room="' + pub + '"]'
    await wait(guest, row)
    await shot(guest, 'online-find')
    await click(guest, row)
    await wait(guest, '#roomcode')
    assert.equal(await guest.textContent('#roomcode'), pub)
    console.log('Public lobby discovery passed')
  }
  await act(host, 'quick')
  await wait(host, '#quickride')
  await host.selectOption('#quickride', '2')
  await guest.waitForFunction(() => document.querySelector('#quickride')?.value === '2')
  await act(guest, 'ready')
  await act(host, 'ready')
  await act(host, 'start')
  await wait(host, 'body[data-screen="WORLD"]')
  await wait(guest, 'body[data-screen="WORLD"]')
  const who = await guest.getAttribute('#ui', 'data-me')
  await guest.reload({ waitUntil: 'domcontentloaded' })
  await wait(guest, 'body[data-screen="WORLD"]')
  assert.equal(await guest.getAttribute('#ui', 'data-me'), who)
  await host.waitForTimeout(2000)
  await shot(host, 'online-world')
  await shot(guest, 'online-return')
  assert.deepEqual(errors, [])
  console.log('Shared ride, two players, live game and rejoin passed')
  await leave(guest)
  await leave(host)
} catch (e) {
  await Promise.allSettled([shot(host, 'fail-host'), shot(guest, 'fail-guest')])
  throw e
} finally {
  await browser.close()
}
