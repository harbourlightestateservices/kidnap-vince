import { mkdir } from 'node:fs/promises'
await mkdir('.tmp/QA', { recursive: true })
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:4382'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--no-first-run',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    ...(process.env.GPU ? ['--enable-gpu'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']),
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = []
function check(p) {
  p.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
}
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }
const a = await browser.newPage({ viewport: { width: 1360, height: 820 } })
check(a)
const click = async (p, sel) => {
  const b = p.locator(sel).first()
  await b.waitFor({ timeout: 12000 })
  if (p === a) await b.click({ timeout: 7000 })
  else await b.tap({ timeout: 7000 })
}
const snap = async (p, n) => p.screenshot({ path: '.tmp/QA/' + n + '.jpg', quality: 86, timeout: 16000 })
try {
  await a.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await a.waitForSelector('[data-go=solo]', { timeout: 5000 })
  await a.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 20000 })
  await a.waitForTimeout(700)
  console.log('Desktop ready + 700ms', await a.evaluate(() => Math.round(performance.now())))
  await snap(a, 'menu')
  const b = await browser.newPage(phone)
  check(b)
  await b.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await b.waitForSelector('[data-go=solo]')
  await b.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 55000 })
  await b.waitForTimeout(460)
  await snap(b, 'phone')
  console.log('Phone rendered', await b.evaluate(() => Math.round(performance.now())))
  if (process.env.PREVIEW) process.exitCode = 0
  else {
    await click(a, '[data-act=settings]')
    await click(a, '[data-act=practice]')
    await a.waitForTimeout(1850)
    await a.keyboard.press('Space')
    assert.match(await a.innerText('#feedback'), /Nice/)
    await click(a, '[data-act=close]')
    await click(a, '[data-go=host]')
    await a.fill('#nick', 'Dom')
    await click(a, '[data-act=enter]')
    await a.waitForSelector('#roomcode')
    const code = (await a.locator('#roomcode').innerText()).trim()
    console.log('Code', code)
    await click(b, '[data-go=join]')
    await b.fill('#nick', 'Touch')
    await b.fill('#joincode', code)
    await click(b, '[data-act=enter]')
    await b.waitForSelector('#roomcode')
    await click(b, '[data-claim=Vince]')
    await b.waitForSelector('[data-me=Vince]')
    await snap(b, 'lobbyPhone')
    await b.setViewportSize({ width: 844, height: 390 })
    await b.waitForTimeout(260)
    await snap(b, 'landscape')
    await b.setViewportSize({ width: 390, height: 844 })
    await b.reload({ waitUntil: 'domcontentloaded' })
    await b.waitForSelector('[data-me=Vince]')
    await b.waitForFunction(() => document.body.dataset.models === '6')
    console.log('Vince reclaimed after rotation and refresh')
    await snap(a, 'lobby')
    await click(a, '[data-act=ready]')
    await click(b, '[data-act=ready]')
    await click(a, '[data-act=start]')
    await a.waitForSelector('[data-phase=VOTE]')
    await snap(a, 'poll')
    await click(a, '[data-ballot="0"]')
    await click(a, '[data-act=lock]')
    await click(b, '[data-act=random]')
    await a.waitForSelector('[data-phase=REVEAL]', { timeout: 12000 })
    console.log('Reveal synced', await b.locator('[data-phase]').getAttribute('data-phase'))
    for (const pg of [a, b])
      await pg.evaluate(() => {
        window.phases = new Set()
        setInterval(() => {
          const ph = document.getElementById('ui').dataset.phase
          window.phases.add(ph)
          const at = parseFloat(document.querySelector('#pointer')?.style.left || 0)
          if (at >= 43 && at <= 58) document.querySelector('[data-hit].yellow:enabled')?.click()
          document.querySelector('[data-wear]:enabled,[data-snack]:enabled')?.click()
        }, 16)
      })
    await a.waitForSelector('[data-phase=EVENT]', { timeout: 32000 })
    await a.waitForSelector('#pointer')
    await snap(a, 'bull')
    if (process.env.GPU) {
      await b.waitForSelector('[data-phase=EVENT] [data-hit].yellow', { timeout: 5000 })
      await snap(b, 'bullPhone')
      console.log('Mobile event status', await b.locator('.chip.mine').innerText())
    }
    await b.waitForSelector('[data-phase=RECAP]', { timeout: 120000 })
    await snap(b, 'finalPhone')
    console.log('Two browser contexts reached recap', await b.evaluate(() => [...window.phases]))
    await click(a, '[data-act=rematch]')
    await b.waitForSelector('#roomcode')
    console.log('Rematch confirmed')
  }
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
