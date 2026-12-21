import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--enable-gpu'],
})
try {
  const p = await browser.newPage()
  const url = process.env.BASE || 'http://127.0.0.1:4382'
  // Compress just the reconnect delays. All network calls and tokens are real.
  await p.addInitScript(() => {
    const timeout = window.setTimeout
    window.setTimeout = (cb, ms, ...args) =>
      timeout(cb, ms >= 900 && ms <= 5000 && ((ms - 500) % 400 === 0 || ms === 5000) ? 90 : ms, ...args)
  })
  await p.goto(url)
  await p.click('[data-go=host]')
  await p.fill('#nick', 'Returning')
  await p.click('[data-act=enter]')
  await p.waitForSelector('#roomcode')
  await p.click('[data-claim=Cameron]')
  await p.waitForSelector('[data-me=Cameron]')
  const initial = await p.evaluate(() => JSON.parse(sessionStorage.getItem('kvs.join')))
  await p.click('[data-act=quick]')
  await p.click('[data-act=ready]')
  await p.click('[data-act=start]')
  await p.waitForSelector('[data-phase=REVEAL]')
  let n = 0
  await p.route('**/matchmake/**', (route) =>
    ++n <= 12 ? route.abort('internetdisconnected') : route.continue(),
  )
  await p.reload({ waitUntil: 'domcontentloaded' })
  await p.waitForSelector('[data-me=Cameron]', { timeout: 13000 })
  const after = await p.evaluate(() => JSON.parse(sessionStorage.getItem('kvs.join')))
  assert.equal(initial.token, after.token)
  assert.equal(initial.code, after.code)
  assert(n >= 13)
  console.log('Recovered the exact seat after 12 failed matchmaker calls')
} finally {
  await browser.close()
}
