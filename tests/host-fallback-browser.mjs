// Get an actual signed checkpoint from a staged local street. The browser
// must recover a damaged newer body without creating a fresh blank night.
import assert from 'node:assert/strict'
import { Client } from '@colyseus/sdk'
import { setTimeout as delay } from 'node:timers/promises'
import { launch } from './solo-lab.mjs'

const site = new URL(process.env.BASE || 'http://127.0.0.1:4783').origin
assert.equal(new URL(site).hostname, '127.0.0.1')
const api = new Client(site)
const donor = await api.create('crew', { nick: 'Owner', scenario: 251, seed: 59 })
donor.reconnection.enabled = false
let save, state
donor.onMessage('state', m => { state = m.s })
donor.onMessage('welcome', () => {})
donor.onMessage('checkpoint', m => { save = m })
async function wait(fn) {
  const end = Date.now() + 10000
  while (!fn()) {
    if (Date.now() > end) throw Error('Timed out ' + fn)
    await delay(40)
  }
}
try {
  await wait(() => state)
  donor.send('act', { type: 'ready' })
  await wait(() => state.players[0].ready)
  donor.send('act', { type: 'start' })
  await wait(() => save)
} finally {
  await donor.leave()
}
const browser = await launch()
const page = await browser.newPage()
const errors = []
page.on('pageerror', e => {
  if (!(e.stack?.includes('/@vite/client') && e.message === 'WebSocket closed without opened.')) errors.push(e.message)
})
page.setDefaultTimeout(45000)
try {
  await page.goto(site, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-go=host]')
  await page.evaluate(record => {
    const slot = 'kvs.night.host'
    localStorage.setItem(slot + '.previous', JSON.stringify(record))
    localStorage.setItem(slot, JSON.stringify({ ...record, savedAt: Date.now(), data: 'D'.repeat(300) }))
  }, { ...save, room: donor.roomId, savedAt: Date.now() - 5000 })
  await page.click('[data-go=host]')
  await page.fill('#nick', 'Returned')
  const attempts = []
  page.on('response', response => {
    if (response.url().includes('/matchmake/create/crew')) attempts.push(response.status())
  })
  await page.click('.continueNight')
  await page.waitForFunction(() => document.querySelector('.resumeBrief') ||
    (document.querySelector('[data-act=enter]')?.disabled === false &&
      document.body.innerText.includes('Could not load this checkpoint')))
  assert.equal(await page.locator('.resumeBrief').count(), 1, 'Valid same-night backup did not open')
  assert.equal(attempts.length, 2)
  assert.notEqual(await page.textContent('#roomcode'), donor.roomId)
  await page.click('[data-act=ready]')
  await page.click('[data-act=start]:enabled')
  await page.waitForSelector('#fp')
  await page.waitForFunction(old => {
    const current = JSON.parse(localStorage.getItem('kvs.night.host'))
    return current?.room !== old && current?.data?.length > 300
  }, donor.roomId)
  assert.deepEqual(errors, [])
  console.log('Recovered a rejected signed checkpoint from the same room and saved the resumed street')
} finally {
  await browser.close()
}
