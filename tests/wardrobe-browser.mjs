import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const folder = 'output/playwright/wardrobe'
await mkdir(folder, { recursive: true })
const base = process.env.BASE || 'http://127.0.0.1:4384'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
})
const errors = []
const classic = '473544103210328c'
const open = async (touch, room = '') => {
  const page = await browser.newPage(
    touch
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1366, height: 768 } },
  )
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 450))
  })
  await page.goto(base + (room ? '/?room=' + room : ''), { waitUntil: 'domcontentloaded' })
  const press = (sel) => (touch ? page.tap(sel) : page.click(sel))
  if (!room) await press('[data-go=host]')
  await page.fill('#nick', touch ? 'Scout' : 'Captain')
  await press('[data-act=enter]')
  await page.waitForSelector('[data-act=style]:enabled', { timeout: 60000 })
  const name = await page.locator('#ui').getAttribute('data-me')
  const option = (field, i) => press(`[data-field="${field}"] [data-option="${i}"]`)
  const choice = async (field) =>
    Number(await page.getAttribute(`[data-field="${field}"] [aria-pressed=true]`, 'data-option'))
  const shot = async (id) => {
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))),
        ),
    )
    const overflow = await page.locator('dialog.stylist').evaluate((d) => {
      const parts = [d, ...d.querySelectorAll('.stylist-tools,.stylist-body,.stylist-view')]
      return parts.filter((e) => e.scrollWidth > e.clientWidth + 2).map((e) => e.className)
    })
    assert.deepEqual(overflow, [])
    await page.screenshot({ path: folder + '/' + id + '.jpg', quality: 92 })
  }
  const act = (key) => press('[data-act="' + key + '"]')
  const tab = (key) => press('[data-tab="' + key + '"]')
  const button = (key) => press('[data-do="' + key + '"]')
  return { page, press, name, option, choice, shot, act, tab, button }
}
try {
  const host = await open(false)
  const code = await host.page.innerText('#roomcode')
  const guest = await open(true, code)
  const portrait = (name) => guest.page.locator('[data-claim="' + name + '"] img').getAttribute('src')
  const before = await portrait(host.name)
  await host.page.evaluate(
    (style) => localStorage.setItem('kvs.looks.v1', JSON.stringify([{ name: 'Classic', style }])),
    classic,
  )
  await host.act('style')
  await host.tab('Saved')
  await host.press('[data-look="0"]')
  await host.tab('Clothes')
  assert.equal(await host.choice('shoes'), 12)
  assert.equal(await host.page.locator('[data-tab="Layers"]').count(), 1)
  await host.tab('Layers')
  assert.equal(await host.choice('jacket'), 0)
  await host.press('[data-set="0"]')
  await host.shot('desktop')
  await host.page.selectOption('#stylist-pose', 'phone')
  await host.shot('phone-pose')
  await host.page.selectOption('#stylist-pose', 'sit')
  await host.shot('seated')
  await host.page.selectOption('#stylist-pose', 'idle')
  await host.tab('Face')
  assert.equal(await host.choice('skin'), 4)
  await host.tab('Layers')
  await host.option('jacket', 4)
  await host.option('jacketColor', 12)
  await host.option('neck', 3)
  await host.shot('scarf')
  await host.tab('Clothes')
  await host.option('legs', 3)
  await host.option('footwear', 2)
  await host.shot('boots')
  await host.tab('Saved')
  await host.page.fill('#stylist-name', 'Deck party')
  await host.press('.stylist-save button')
  await host.button('wear')
  const saved = await host.page.evaluate((key) => localStorage.getItem(key), 'kvs.style.' + host.name)
  assert.equal(saved.length, 21)
  assert.equal(saved.slice(16), '4c323')
  await guest.page.waitForFunction(
    ({ name, before }) => document.querySelector('[data-claim="' + name + '"] img')?.src !== before,
    { name: host.name, before },
  )
  assert.notEqual(await portrait(host.name), before)
  await guest.act('style')
  await guest.tab('Layers')
  await guest.press('[data-set="1"]')
  await guest.shot('phone')
  await guest.option('jacketColor', 6)
  await guest.shot('closeup')
  await guest.page.setViewportSize({ width: 568, height: 320 })
  await guest.option('neck', 1)
  await guest.shot('landscape')
  await guest.page.setViewportSize({ width: 320, height: 568 })
  await guest.tab('Clothes')
  await guest.option('footwear', 3)
  await guest.shot('narrow')
  await guest.button('wear')
  await host.act('style')
  await host.tab('Layers')
  assert.equal(await host.choice('jacket'), 4)
  await host.button('reset')
  await host.tab('Saved')
  await host.press('[data-look="0"]')
  await host.tab('Layers')
  assert.equal(await host.choice('neck'), 3)
  await host.tab('Saved')
  await host.press('[data-look="1"]')
  await host.tab('Layers')
  assert.equal(await host.choice('jacket'), 0)
  await host.page.keyboard.press('Escape')
  assert.equal(await host.page.evaluate((key) => localStorage.getItem(key), 'kvs.style.' + host.name), saved)
  assert.deepEqual(errors, [])
  console.log(
    'Desktop and mobile wardrobes passed old and new presets, preview, remote portrait, cancel and rotate.',
  )
} finally {
  await browser.close()
}
