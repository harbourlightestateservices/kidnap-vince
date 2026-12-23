import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launch } from './solo-lab.mjs'

const base = new URL(process.env.BASE || 'http://127.0.0.1:4765/')
assert.equal(base.hostname, '127.0.0.1')
const folder = 'output/playwright/stylist'
await mkdir(folder, { recursive: true })
const browser = await launch()
const errors = []
const classic = '473544103210328c', layered = classic + '4c323'

async function editor(phone) {
  const p = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    hasTouch: phone, isMobile: phone, reducedMotion: phone ? 'reduce' : 'no-preference',
  })
  p.setDefaultTimeout(45000)
  p.on('pageerror', e => { if (!e.stack?.includes('/@vite/client')) errors.push(e.message) })
  p.on('console', e => {
    if (e.type() !== 'error') return
    // GAME_TEST runs with hot reload disabled. Ignore only its dev socket.
    const line = e.text()
    if (line.includes('ws://127.0.0.1:24678/?token=') || line.startsWith('[vite] failed to connect to websocket') ||
        line.startsWith('Failed to send error to Vite server: Error: WebSocket closed without opened.')) return
    errors.push(line.slice(0, 700))
  })
  const tap = selector => phone ? p.tap(selector) : p.click(selector)
  const act = key => tap('[data-act="' + key + '"]')
  const tab = key => tap('[data-tab="' + key + '"]')
  const button = key => tap('[data-do="' + key + '"]')
  const option = (field, i) => tap('[data-field="' + field + '"] [data-option="' + i + '"]')
  const choice = field => p.getAttribute('[data-field="' + field + '"] [aria-pressed=true]', 'data-option')
  const shot = async name => {
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
    const issues = await p.locator('dialog.stylist').evaluate(d => {
      const nodes = [d, ...d.querySelectorAll('.stylist-tabs,.stylist-tools,.stylist-view,.stylist-body,fieldset,footer')]
      const issues = nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName)
      for (const b of d.querySelectorAll('button:enabled')) {
        if (!b.getClientRects().length) continue
        const r = b.getBoundingClientRect()
        if (r.width < 43.9 || r.height < 43.9) issues.push([b.title || b.textContent, r.width, r.height])
      }
      return issues
    })
    await p.screenshot({ path: folder + '/fitting-' + name + '.jpg', quality: 94 })
    assert.deepEqual(issues, [], name + ' has an overflow or a small button')
  }
  const open = async () => {
    await tap('[data-go=solo]')
    await p.fill('#nick', 'Harbour')
    await act('enter')
    await p.waitForSelector('[data-act=style]:enabled')
    await act('style')
    await p.waitForSelector('dialog.stylist[open]')
  }
  const gallery = async () => {
    const names = await p.locator('[data-claim]').evaluateAll(nodes => nodes.map(n => n.dataset.claim))
    assert.equal(names.length, 6)
    const me = await p.getAttribute('#ui', 'data-me')
    const choose = async name => {
      const card = '[data-claim="' + name + '"]'
      if (!await p.locator(card + '.selected').count()) await tap(card)
      await p.waitForSelector(card + '.selected')
    }
    for (const [i, name] of names.entries()) {
      await choose(name)
      await act('style')
      await button('reset')
      await shot(name + '-original')
      await tab('Saved')
      await tap('[data-look="0"]')
      await tab('Body')
      await option('fit', 1 + i % 3)
      await option('build', 3 - i % 3)
      await option('tattoo', 1 + i % 4)
      await shot(name + '-ink')
      await tab('Hair')
      await option('cut', 6 + i % 3)
      await option('beard', 8 - i % 3)
      await shot(name + '-style')
      await tab('Layers')
      await option('jacket', i % 2 ? 5 : 6)
      await p.selectOption('#stylist-zoom', 'Full body')
      await shot(name + '-outfit')
      await button('turn')
      await shot(name + '-back')
      await button('close')
    }
    await choose(me)
  }
  try {
    await p.addInitScript(({ phone, classic, layered }) => {
      if (sessionStorage.stylistSeed) return
      sessionStorage.stylistSeed = '1'
      localStorage.setItem('kvs.settings', JSON.stringify({ low: phone, motion: phone, music: 0, voices: 0 }))
      localStorage.setItem('kvs.looks.v1', JSON.stringify([
        { name: 'First', style: classic }, { name: 'Second', style: layered }, { name: 'Broken', style: 'x' },
      ]))
      if (!phone) localStorage.setItem('kvs.career.1.0', JSON.stringify({ version: 1,
        totals: { nights: 2, six: 1, safe: 1, streak: 1, rescues: 1, clean: 5, calls: 3, delivery: 5 } }))
    }, { phone, classic, layered })
    await p.goto(base.href, { waitUntil: 'domcontentloaded' })
    await open()
    const me = await p.getAttribute('#ui', 'data-me')
    if (!phone) {
      await p.keyboard.press('ArrowRight')
      await p.keyboard.press('ArrowRight')
      assert.equal(await p.getAttribute(':focus', 'data-tab'), 'Body')
      await p.keyboard.press('Tab')
      await p.keyboard.press('ArrowRight')
      assert.equal(await choice('build'), '1')
      await p.keyboard.press('Control+z')
      assert.equal(await choice('build'), '0')
    }
    await tab('Saved')
    assert.equal(await p.locator('[data-look]').count(), 2)
    await tap('[data-look="1"]')
    await tab('Clothes')
    assert.equal(await choice('footwear'), '2')
    await button('reset')
    await tab('Face')
    await option('expression', 4)
    await option('ears', 4)
    await option('glasses', 6)
    await tab('Hair')
    await option('cut', phone ? 7 : 8)
    await option('hair', 11)
    await option('beard', 6)
    await shot(phone ? 'phone-hair' : 'hair')
    await tab('Body')
    await option('build', 2)
    await option('fit', 1)
    await option('idle', 2)
    await option('walk', 3)
    assert.equal(await p.inputValue('#stylist-pose'), 'walk')
    await shot(phone ? 'phone-walk' : 'walk')
    await option('tattoo', 3)
    await option('ink', 2)
    assert.equal(await p.inputValue('#stylist-zoom'), 'Arms')
    await shot(phone ? 'phone-ink' : 'ink')
    await tab('Gear')
    await option('wrist', 4)
    await option('metal', 5)
    await tab('Layers')
    const reward = p.locator('[data-field=jacket] [data-option="6"]')
    assert.equal(await reward.isDisabled(), phone)
    await option('jacket', phone ? 5 : 6)
    await option('neck', phone ? 4 : 5)
    await shot(phone ? 'phone-jacket' : 'jacket')
    await tab('Clothes')
    await option('footwear', phone ? 4 : 6)
    await option('trim', 13)
    await p.selectOption('#stylist-zoom', 'Shoes')
    await shot(phone ? 'phone-shoes' : 'shoes')
    if (phone) {
      await p.setViewportSize({ width: 320, height: 568 })
      await tab('Body')
      await shot('narrow')
      await p.setViewportSize({ width: 568, height: 320 })
      await tab('Layers')
      await shot('landscape')
      await p.setViewportSize({ width: 390, height: 844 })
    }
    await tab('Saved')
    await p.fill('#stylist-name', 'Wharf')
    await tap('.stylist-save button')
    await shot(phone ? 'phone-saved' : 'saved')
    await button('wear')
    const key = 'kvs.style.' + me
    const saved = await p.evaluate(k => localStorage.getItem(k), key)
    assert.equal(saved.length, 29)
    await p.waitForFunction(name => document.querySelector('[data-claim="' + name + '"] img')?.src.startsWith('data:image'), me)
    await act('style')
    await button('random')
    await button('undo')
    await tab('Body')
    assert.equal(await choice('tattoo'), '3')
    await p.keyboard.press('Escape')
    assert.equal(await p.evaluate(k => localStorage.getItem(k), key), saved)
    if (!phone && process.argv.includes('--gallery')) await gallery()
    await p.reload({ waitUntil: 'domcontentloaded' })
    await open()
    await tab('Body')
    assert.equal(await choice('build'), '2')
    assert.equal(await choice('walk'), '3')
    await button('wear')
    await act('quick')
    await act('ready')
    await act('start')
    await p.waitForSelector('#fp')
    if (!phone) {
      await p.keyboard.down('w')
      await p.evaluate(() => new Promise(r => {
        let frames = 16
        const frame = () => --frames ? requestAnimationFrame(frame) : r()
        requestAnimationFrame(frame)
      }))
      await p.screenshot({ path: folder + '/fitting-street.jpg', quality: 94 })
      await p.keyboard.up('w')
    }
    assert.equal(await p.locator('dialog.stylist').count(), 0)
    assert.deepEqual(errors, [])
    console.log(phone ? 'Touch and reduced motion' : 'Keyboard and earned looks', 'passed through reload and street entry')
  } catch (error) {
    console.error(errors, await p.evaluate(() => document.body.innerText.slice(0, 500)))
    await p.screenshot({ path: folder + '/fitting-fail.jpg', quality: 92 }).catch(() => {})
    throw error
  } finally {
    await p.close()
  }
}

try {
  if (!process.argv.includes('--phone-only')) await editor(false)
  if (!process.argv.includes('--desktop-only')) await editor(true)
} finally {
  await browser.close()
}
