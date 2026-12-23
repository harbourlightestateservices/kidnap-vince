import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
const base = process.env.BASE || 'http://127.0.0.1:4720/'
const directory = path.resolve('.tmp/offline-' + Date.now())
await mkdir(directory, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_EXE ||
    (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
  args: ['--enable-gpu'],
})
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  acceptDownloads: true,
})
const page = await context.newPage()
const errors = [],
  missing = []
const click = (a) => page.tap('[data-act="' + a + '"]')
page.on('pageerror', (e) => {
  if (!e.stack?.includes('/@vite/client')) errors.push(e.message)
})
page.on('response', (r) => {
  if (r.status() >= 400) missing.push(r.url())
})
const models = () =>
  page.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 40000 })
const snap = (n) => page.screenshot({ path: directory + '/' + n + '.jpg', quality: 93 })
const enter = async () => {
  await models()
  assert.equal(await page.locator('[data-go=host]').count(), 0)
  await page.tap('[data-go=solo]')
  await page.fill('#nick', 'Pilot')
  await click('enter')
  await page.waitForSelector('#roomcode')
  await click('quick')
  await click('ready')
  await click('start')
  await page.waitForSelector('#fp')
  await page.waitForTimeout(550)
  assert.match(await page.locator('#task').textContent(), /Vince/)
}
try {
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await models()
  await click('download')
  await snap('options')
  const file = page.waitForEvent('download')
  await page.tap('.fileGame')
  const download = await file
  const location = path.join(directory, download.suggestedFilename())
  await download.saveAs(location)
  await page.tap('#cacheGame')
  await page.waitForFunction(
    () => document.getElementById('cacheGame')?.textContent.includes('Game saved'),
    null,
    { timeout: 105000 },
  )
  await snap('saved')
  await click('close')
  await click('download')
  await page.waitForFunction(()=>document.getElementById('cacheNote')?.textContent.includes('up to date'))
  const size=await page.locator('.fileGame').innerText()
  assert.match(size,/\d+\.\d MB/)
  const revision=await page.evaluate(async()=>{
    const cache=await caches.open('kvs-solo-v1')
    const r=await cache.match('/solo-offline.html')
    return r?.headers.get('X-Solo-Revision')
  })
  assert.match(revision,/^[0-9a-f]{64}$/)
  await snap('up-to-date')
  await click('close')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await enter()
  await snap('airplane-mode')
  await page.addInitScript(()=>{
    Object.defineProperty(window,'DecompressionStream',{value:undefined})
    Object.defineProperty(window,'TransformStream',{value:undefined})
  })
  await page.goto(pathToFileURL(location).href, { waitUntil: 'domcontentloaded' })
  await enter()
  await snap('downloaded')
  assert.deepEqual(errors, [])
  assert.deepEqual(missing, [])
  console.log('Browser saved and downloaded game. Both opened and drove offline with six models.', directory)
} catch (e) {
  console.error(
    errors,
    missing,
    await page
      .locator('body')
      .innerText()
      .then((t) => t.slice(0, 400)),
    directory,
  )
  await snap('failure')
  throw e
} finally {
  await browser.close()
}
