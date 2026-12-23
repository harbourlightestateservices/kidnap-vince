import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await launch()
try {
  const base = process.env.BASE || 'http://127.0.0.1:4790/'
  const p = await browser.newPage({ viewport: { width: 1200, height: 735 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(0, 240))
  })
  p.setDefaultTimeout(48000)
  await mkdir('.tmp/play-check', { recursive: true })
  await p.goto(base, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6')
  await p.click('[data-go=solo]')
  await p.fill('#nick', 'Harbour')
  await p.click('[data-act=enter]')
  await p.waitForSelector('#roomcode')
  await p.click('[data-act=quick]')
  await p.click('[data-act=ready]')
  await p.click('[data-act=start]')
  await p.waitForSelector('#fp #checkin')
  await p.keyboard.down('w')
  await p.waitForFunction(() => parseFloat(document.querySelector('#gauge')?.textContent || '0') > 4, null, {
    timeout: 16000,
  })
  await p.keyboard.up('w')
  await p.screenshot({ path: '.tmp/play-check/drive.jpg' })
  const body = await p.locator('#fp').innerText()
  console.log(body.slice(0, 360))
  assert.match(body, /Vince/i)
  await p.keyboard.press('p')
  await p.waitForSelector('#cell:not([hidden])')
  assert.match(await p.locator('#cell').innerText(), /trust/i)
  await p.click('[data-phone=text1]')
  await p.waitForSelector('#cell', { state: 'hidden' })
  await p.click('#inspectMeters')
  await p.waitForSelector('#contents #visibilityBreakdown')
  console.log('Risk', await p.innerText('#visibilityBreakdown'))
  await p.screenshot({ path: '.tmp/play-check/risks.jpg' })
  await p.click('#closePack')
  assert.deepEqual(errors, [])
  console.log('PASS', new URL(base).host, 'six models, solo start, drive, phone, risk and exit')
} finally {
  await browser.close()
}
