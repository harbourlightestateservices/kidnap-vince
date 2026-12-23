// Run against tests/trade-server.ts only.
import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const url = new URL(process.env.BASE || 'http://127.0.0.1:4770/')
assert.equal(url.hostname, '127.0.0.1')
const root = '.tmp/trade'
await mkdir(root, { recursive: true })
const b = await launch(),
  errors = [],
  pages = []
const snap = (p, k) => p.screenshot({ path: root + '/' + k + '.jpg', quality: 90 })
async function open(invite = '') {
  const p = await b.newPage({
    viewport: invite ? { width: 320, height: 568 } : { width: 1230, height: 780 },
    isMobile: !!invite,
    hasTouch: !!invite,
  })
  pages.push(p)
  p.setDefaultTimeout(32000)
  p.on('pageerror', (e) => {
    if (!e.stack?.includes('/@vite/client')) errors.push(e.message)
  })
  await p.addInitScript(() =>
    localStorage.setItem('kvs.settings', JSON.stringify({ low: true, muted: true })),
  )
  await p.goto(url.href + (invite ? '?room=' + invite : ''), { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6')
  if (!invite) await p.click('[data-go=host]')
  await p.fill('#nick', invite ? 'Mobile' : 'Computer')
  await p.click('[data-act=enter]')
  await p.waitForSelector('#roomcode')
  return p
}
try {
  const host = await open()
  const peer = await open(await host.textContent('#roomcode'))
  await host.click('[data-act=quick]')
  await host.selectOption('#quickride', '0')
  await Promise.all(pages.map((p) => p.click('[data-act=ready]')))
  await host.click('[data-act=start]')
  await Promise.all(pages.map((p) => p.waitForSelector('#pack')))
  await host.click('#pack')
  await host.click('#openTrades')
  await host.selectOption('#giveItem', '1/35')
  await host.selectOption('#givePrice', '10')
  await snap(host, 'seller')
  await host.click('#offerItem')
  await peer.waitForSelector('#pack.invited')
  await peer.tap('#pack')
  await peer.waitForSelector('[data-role^="trade:yes"]')
  await snap(peer, 'offered')
  await peer.tap('[data-role^="trade:yes"]')
  await peer.waitForFunction(() => document.querySelector('#wallet').textContent === '$35')
  await host.waitForFunction(() => document.querySelector('#wallet').textContent === '$55')
  await peer.tap('#pack')
  await peer.waitForSelector('[data-role="bag:1:35"]')
  await snap(peer, 'received')
  await peer.tap('#openTrades')
  await peer.selectOption('#giveItem', '0/9')
  await peer.tap('#offerItem')
  await host.waitForSelector('#pack.invited')
  await host.click('#pack')
  await host.click('[data-role^="trade:no"]')
  await peer.waitForFunction(() => !document.querySelector('#pack.invited'))
  await peer.tap('#pack')
  await peer.waitForSelector('[data-role="bag:0:9"]')
  assert.deepEqual(errors, [])
  console.log('PASS desktop/mobile $10 accepted, declined gift retained')
} catch (e) {
  console.log(errors)
  for (const p of pages) {
    await snap(p, 'error' + pages.indexOf(p))
    console.log((await p.locator('body').innerText()).slice(-400))
  }
  throw e
} finally {
  await b.close()
}
