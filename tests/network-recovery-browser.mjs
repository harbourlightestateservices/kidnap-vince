// Hold server messages on one real browser connection without closing its
// socket. A second SDK player keeps the staged game running throughout.
import { launch } from './solo-lab.mjs'
import { Client } from '@colyseus/sdk'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'

const site = new URL(process.env.BASE || 'http://127.0.0.1:4783').origin
assert.equal(new URL(site).hostname, '127.0.0.1')
const browser = await launch()
const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const errors = []
let interrupted = false, connections = 0, skipped = 0, guest, state, me
const wait = async fn => {
  const end = Date.now() + 15000
  while (!fn()) {
    if (Date.now() > end) throw Error('Timed out ' + fn)
    await delay(40)
  }
}
p.on('pageerror', error => {
  // This loopback server intentionally disables Vite's hot-reload socket.
  if (error.stack?.includes('/@vite/client') && error.message === 'WebSocket closed without opened.') return
  errors.push(error.message)
})
p.setDefaultTimeout(45000)
await p.routeWebSocket(/sessionId=/, socket => {
  const server = socket.connectToServer()
  const id = ++connections
  server.onMessage(data => {
    if (id === 1 && interrupted) skipped++
    else socket.send(data)
  })
})
const seat = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('kvs.join')))
const action = name => p.tap('[data-act="' + name + '"]')
try {
  await p.goto(site + '/?scenario=151&seed=112', { waitUntil: 'domcontentloaded' })
  await p.tap('[data-go=host]')
  await p.fill('#nick', 'Player')
  await action('enter')
  await p.waitForSelector('#roomcode')
  await p.waitForSelector('[data-act=style]:enabled')
  const original = await seat()
  guest = await new Client(site).joinById(original.code, { nick: 'Friend' })
  guest.reconnection.enabled = false
  guest.onMessage('welcome', () => {})
  guest.onMessage('checkpoint', () => {})
  guest.onMessage('state', m => { state = m.s; me = m.me })
  await wait(() => state && me)
  const send = (type, value) => guest.send('act', { type, value, epoch: state.epoch })
  send('ready')
  await action('ready')
  await p.tap('[data-act=start]:enabled')
  await p.waitForSelector('#festival')
  await wait(() => state.world?.festival?.kind === 'court')
  const before = state.world.festival.elapsed
  assert.equal(connections, 1)
  interrupted = true
  await wait(() => connections > 1)
  await p.waitForFunction(() => !document.getElementById('reconnect').textContent &&
    document.querySelector('#ui')?.dataset.me === 'Brandon')
  assert.equal((await seat()).token, original.token)
  assert.equal((await seat()).code, original.code)
  assert(skipped >= 3)
  assert(state.world.festival.elapsed > before + 5000)
  await p.waitForSelector('#festival')
  console.log('Silent socket replaced, mobile tab returned to its original live court after',
    Math.round(state.world.festival.elapsed - before), 'ms')
  // A real reload should not allocate a new seat or a second host.
  await p.reload({ waitUntil: 'domcontentloaded' })
  await p.waitForSelector('#festival')
  assert.equal((await seat()).token, original.token)
  await wait(() => state.players[0].online && state.host === me)
  send('remove', 'Brandon')
  await p.waitForSelector('[data-go=host]')
  assert.equal(await seat(), null)
  await wait(() => state.roomLocked && !state.players[0].nick)
  assert.deepEqual(errors, [])
  console.log('Reload preserved ownership, moderator removal returned the browser to the title screen')
} catch (error) {
  console.error({ errors, connections, skipped, phase: state?.phase,
    excerpt: await p.evaluate(() => document.body.innerText.slice(0, 320)).catch(() => '') })
  throw error
} finally {
  if (guest) await guest.leave()
  await browser.close()
}
