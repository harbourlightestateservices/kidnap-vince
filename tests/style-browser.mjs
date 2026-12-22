import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const folder = 'output/playwright/stylist'
await mkdir(folder, { recursive: true })
const base = process.env.BASE || 'http://127.0.0.1:4384'
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: [
    '--enable-gpu',
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const host = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
const errors = []
for (const p of [host, guest]) {
  p.setDefaultTimeout(25000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 400))
    }
  })
}
const attr = (key, value) => '[' + key + '="' + value + '"]'
const press = (page, sel) => (page === guest ? page.tap(sel) : page.click(sel))
const act = (page, key) => press(page, attr('data-act', key))
const ui = (page, key) => press(page, attr('data-do', key))
const tab = (page, key) => press(page, attr('data-tab', key))
const choice = (page, field, id) => press(page, attr('data-field', field) + ' ' + attr('data-option', id))
async function shot(page, name) {
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))),
  )
  await page.screenshot({ path: folder + '/live-' + name + '.jpg', quality: 90 })
}
const portrait = (page, id) => page.locator(attr('data-claim', id) + ' img').getAttribute('src')
const seat = (page) => page.locator('#ui').getAttribute('data-me')
async function lobby(page, url, nick) {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  if (page === host) await press(page, '[data-go="host"]')
  await page.fill('#nick', nick)
  await act(page, 'enter')
  await page.waitForSelector('[data-act=style]:enabled', { timeout: 55000 })
}
async function changed(page, id, src) {
  await page.waitForFunction(
    ({ id, src }) => {
      const image = document.querySelector('[data-claim="' + id + '"] img')
      return image?.src && image.src !== src
    },
    { id, src },
  )
}
try {
  await lobby(host, base, 'Captain')
  const code = await host.textContent('#roomcode')
  await lobby(guest, base + '/?room=' + code, 'Bow')
  const me = await seat(host),
    them = await seat(guest)
  assert.notEqual(me, them)
  const original = await portrait(guest, me)
  await shot(guest, 'lobby')
  await act(host, 'style')
  await host.waitForSelector('dialog.stylist[open]')
  await choice(host, 'skin', 4)
  await choice(host, 'glasses', 4)
  await tab(host, 'Hair')
  await choice(host, 'cut', 3)
  await choice(host, 'hair', 6)
  await tab(host, 'Gear')
  await choice(host, 'hat', 2)
  await choice(host, 'hatColor', 7)
  await shot(host, 'desktop')
  await tab(host, 'Clothes')
  await choice(host, 'shirt', 8)
  await choice(host, 'print', 2)
  await host.selectOption('#stylist-pose', 'run')
  await shot(host, 'run')
  await tab(host, 'Saved')
  await host.fill('#stylist-name', '<b>Ship shape</b>')
  await press(host, '.stylist-save button')
  assert.equal(await host.locator('.stylist-saved span').innerText(), '<b>Ship shape</b>')
  await ui(host, 'wear')
  await changed(guest, me, original)
  await shot(guest, 'remote')
  const received = await portrait(guest, me)
  assert.match(received, /^data:image\//)
  await act(guest, 'style')
  await choice(guest, 'eyes', 4)
  await choice(guest, 'glasses', 4)
  await shot(guest, 'phone')
  await guest.setViewportSize({ width: 568, height: 320 })
  await tab(guest, 'Gear')
  await choice(guest, 'hat', 4)
  await shot(guest, 'landscape')
  await ui(guest, 'close')
  await shot(guest, 'landscape-lobby')
  await act(guest, 'style')
  await ui(guest, 'random')
  await ui(guest, 'wear')
  await guest.setViewportSize({ width: 390, height: 844 })
  await press(host, '[data-claim=Vince]')
  await host.waitForSelector('#ui[data-me=Vince]')
  await changed(guest, me, received)
  assert.equal(await portrait(guest, me), original)
  await press(host, attr('data-claim', me))
  await changed(guest, me, original)
  await act(host, 'style')
  await tab(host, 'Saved')
  await ui(host, 'reset')
  await press(host, '[data-look="0"]')
  await tab(host, 'Gear')
  assert.equal(await host.getAttribute('[data-field=hat] [aria-pressed=true]', 'data-option'), '2')
  await host.keyboard.press('Escape')
  await host.waitForSelector('.stylist', { state: 'detached' })
  await act(guest, 'ready')
  await act(guest, 'style')
  await act(host, 'ready')
  await act(host, 'start')
  await guest.waitForSelector('.stylist', { state: 'detached' })
  await guest.waitForFunction(() => document.body.dataset.screen !== 'LOBBY')
  assert.deepEqual(errors, [])
  console.log(
    'Two seats passed desktop and touch styling, remote portraits, switching, restoration, cancel, and phase cleanup',
  )
} finally {
  await browser.close()
}
