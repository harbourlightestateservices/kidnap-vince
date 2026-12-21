// Developer-only browser smoke and art review. Start the Vite development server first.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:4383'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding'],
})
await mkdir('.tmp/QA', { recursive: true })
const page = await browser.newPage({ viewport: { width: 1024, height: 660 }, hasTouch: true })
let errors = []
page.on('pageerror', (e) => {
  console.log('Page error', e)
  errors.push(e.message)
})
const snap = async (name) => {
  await page.waitForTimeout(650)
  await page.screenshot({ path: '.tmp/QA/' + name + '.jpg', quality: 82, timeout: 30000 })
}
async function go(path) {
  await page.goto(base + path, { timeout: 60000, waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.body.dataset.models === '6', undefined, { timeout: 50000 })
}
try {
  await go('/?wardrobe')
  await page.waitForSelector('.devmenu')
  await page.waitForTimeout(300)
  for (let i = 0; i < 6; i++) {
    await page.selectOption('.devmenu select', { index: i })
    if (i === 0) await snap('normal')
    if (i === 0) await page.locator('.devmenu button').tap()
    await snap('over' + i)
  }
  console.log('Wardrobe, six models')
  await go('/?lab')
  await page.waitForSelector('.devmenu')
  await page.tap('[data-act=settings]')
  for (const k of ['music', 'effects', 'voices']) {
    await page.focus('[data-setting=' + k + ']')
    await page.keyboard.press('Home')
  }
  await page.tap('[data-setting=motion]')
  await page.tap('[data-setting=low]')
  await page.tap('[data-act=close]')
  let prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('kvs.settings')))
  assert.equal(prefs.music + prefs.effects + prefs.voices, 0)
  console.log('Settings muted', prefs)
  for (let n of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
    if (n !== 2) await go('/?lab')
    await page.selectOption('.devmenu select', { index: n })
    await page.tap('.devmenu button')
    await page.tap('[data-go=solo]')
    await page.fill('#nick', 'Tester')
    await page.keyboard.press('Enter')
    await page.waitForSelector('#roomcode', { timeout: 12000 })
    await page.tap('[data-act=ready]')
    await page.tap('[data-act=start]')
    await page.waitForSelector(
      n <= 6
        ? '[data-phase=EVENT] #pointer'
        : n === 7 || n === 8
          ? '#pointer'
          : n === 9
            ? '[data-phase=WEDDING]'
            : '[data-phase=RECAP]',
      { timeout: 24000 },
    )
    await snap('scene' + n)
    console.log('Scenario', n, await page.locator('#ui').getAttribute('data-phase'))
    await page.evaluate(() => sessionStorage.clear())
  }
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
