// Pick an outfit and kit via the real vote screens and spend each once.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const base = process.env.BASE || 'http://127.0.0.1:4382'
const path = '.tmp/QA/'
await mkdir(path, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--enable-gpu', '--no-first-run'],
})
const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
page.setDefaultTimeout(20000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const shot = (name) => page.screenshot({ path: path + name + '.jpg', quality: 88 })
try {
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 65000 })
  await page.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 75000 })
  await page.tap('[data-go=solo]')
  await page.fill('#nick', 'Ballot')
  await page.tap('[data-act=enter]')
  await page.tap('[data-act=ready]')
  await page.tap('[data-act=start]')
  for (const [k, id] of [0, 1, 0].entries()) {
    await page.tap('#poll-' + k + '-' + id)
    assert.ok(Number(await page.innerText('#timer')) > 0)
    if (k < 2) assert.match(await page.innerText('#poll-' + k + '-' + id), /Drink effect/i)
    await shot('pick' + k)
    await page.tap('[data-act=lock]')
    await page.waitForSelector('.tally .voter')
    assert.match(await page.innerText('.voter'), /Brandon/)
    await shot('result' + k)
  }
  await page.waitForSelector('#fp.hunting.driving')
  const sus = () => page.locator('#suspicion').evaluate((el) => Number(el.getAttribute('aria-valuenow')))
  const initial = await sus()
  assert.ok(initial >= 9 && initial < 13)
  assert.equal(await page.textContent('#suspicionRate'), '+1/3s')
  await page.tap('#pack')
  await shot('picked-pack')
  await page.tap('#contents [data-role=kit]')
  await page.waitForFunction(() => document.getElementById('pack')?.textContent === 'Pack 1')
  assert.ok((await sus()) <= 1)
  await page.waitForFunction(
    () => Number(document.querySelector('#suspicion').getAttribute('aria-valuenow')) >= 2,
  )
  await page.tap('#pack')
  assert.ok(await page.isDisabled('#contents [data-role=kit]'))
  await page.tap('#contents [data-role=outfit]')
  await page.waitForFunction(() => document.getElementById('pack')?.textContent === 'Pack 0')
  assert.ok((await sus()) <= 1)
  assert.deepEqual(errors, [])
  console.log('Mobile votes, reveal timers, Group Sus and one-use Pack passed', new URL(base).origin)
} catch (e) {
  console.log(errors, (await page.innerText('body')).slice(-400))
  await shot('vote-fail')
  throw e
} finally {
  await browser.close()
}
