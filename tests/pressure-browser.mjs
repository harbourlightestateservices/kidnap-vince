// Run with node --import tsx tests/pressure-server.ts on loopback, after npm run build.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:4464/'
await mkdir('.tmp/QA', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: [
    '--enable-gpu',
    '--no-first-run',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
})
const errors = []
async function scenario(mode, touch) {
  const p = await browser.newPage(
    touch
      ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 1280, height: 740 } },
  )
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(String(e)))
  const tap = (s) => (touch ? p.tap(s) : p.click(s))
  const shot = (name) => p.screenshot({ path: '.tmp/QA/check-' + name + '.jpg', quality: 86 })
  async function winRing() {
    await p.waitForSelector('#checkFace')
    const r = await p.locator('#checkFace').boundingBox()
    const image = shot(mode + '-dial')
    // Aim within the painted zone and wait for the acknowledged turn,
    // including the one recovery sweep allowed after a miss.
    for (let j = 0; j < (mode === 'Cuffs' ? 4 : 3); j++) {
      const turn = await p.waitForFunction(
        () => {
          const check = document.querySelector('#check')
          if (check.hidden) return 'complete'
          if (!document.querySelector('#checkFace.timely')) return false
          const angle = (id) => parseFloat(document.getElementById(id).getAttribute('transform').slice(7))
          const arc = parseFloat(document.querySelector('#safeArc').getAttribute('stroke-dasharray'))
          return Math.abs(angle('checkHand') - angle('aimTick')) < arc * 0.32 && check.dataset.id
        },
        null,
        { polling: 'raf', timeout: 3000 },
      )
      if ((await turn.jsonValue()) === 'complete') break
      if (touch) {
        await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
      } else await p.keyboard.press('e')
      await p.waitForFunction(
        (id) => {
          const check = document.querySelector('#check')
          return check.hidden || check.dataset.id !== id
        },
        turn,
        { polling: 'raf', timeout: 1500 },
      )
    }
    await p.waitForSelector('#check', { state: 'hidden' })
    await image
  }
  try {
    await p.goto(base, { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 45000 })
    await tap('[data-go=solo]')
    await p.fill('#nick', mode)
    await tap('[data-act=enter]')
    await p.waitForSelector('#roomcode')
    if (mode === 'Ring') await tap('[data-claim=Vince]')
    await tap('[data-act=quick]')
    await tap('[data-act=ready]')
    await tap('[data-act=start]')
    await p.waitForSelector('#fp')
    if (mode === 'Ring' || mode === 'Cuffs') {
      await winRing()
      if (mode === 'Ring') await p.waitForSelector('[data-role=burst]')
      else
        await p.waitForFunction(
          () => document.querySelector('#suspicion').getAttribute('aria-valuenow') === '12',
        )
    } else if (mode === 'Custody') {
      await p.waitForSelector('#standins summary')
      await tap('#standins summary')
      await shot(mode)
      await tap('[data-standin=Dominic]')
      await p.waitForSelector('#ui[data-me=Dominic] #fp:not(.watch)')
      await p.reload({ waitUntil: 'domcontentloaded' })
      await p.waitForSelector('#ui[data-me=Dominic] #fp')
    } else if (mode === 'Rescue') {
      await p.waitForSelector('#use:has-text("Break into jail")')
      await tap('#use')
      await p.waitForSelector('#fp.jail')
      await shot(mode)
    } else if (mode === 'Trip') {
      await p.waitForSelector('#buzz[aria-valuenow="50"]')
      await shot(mode)
    } else {
      await p.waitForSelector('#use:has-text("Get out")')
      await tap('#use')
      await p.waitForSelector('#fp.onfoot')
      await p.waitForSelector(mode === 'CPR' ? '#use:has-text("Resuscitate")' : '#use:has-text("Wrestle")')
      await shot(mode)
      await tap('#use')
      await winRing()
      if (mode === 'Crash') {
        await p.waitForSelector('#fp.phoneShot')
        await p.waitForTimeout(1180)
        await shot('Snap')
      }
      await p.waitForSelector('#fp.seated')
      if (mode === 'CPR') await p.waitForSelector('#notice:has-text("Resuscitated")')
    }
    console.log('PASS', mode, touch ? 'touch' : 'desktop')
  } catch (e) {
    await shot(mode + '-error')
    console.log('FAILED', mode, (await p.innerText('body')).slice(-330))
    errors.push(mode + ' ' + e.message.slice(0, 100))
  } finally {
    await p.close()
  }
}
try {
  for (const name of process.argv.length > 2
    ? process.argv.slice(2)
    : ['Ring', 'Cuffs', 'Custody', 'Rescue', 'Trip', 'CPR', 'Crash'])
    await scenario(name, name !== 'Cuffs')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
