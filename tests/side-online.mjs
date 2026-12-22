// Start with BASE pointed at a local dev server. The two browsers play
// through the UI. No simulated controls, server writes or mocked sockets.
import { launch } from './solo-lab.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4384/')
const browser = await launch()
const errors = []
const host = await browser.newPage({ viewport: { width: 1360, height: 810 } })
const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const name = (p) => (p === host ? 'host' : 'guest')
const pages = [host, guest]
const dir = '.tmp/split'
await mkdir(dir, { recursive: true })
const image = (p, suffix) => p.screenshot({ path: dir + '/' + name(p) + '-' + suffix + '.jpg', quality: 92 })
const capture = (suffix) => Promise.all(pages.map((p) => image(p, suffix)))
const stats = { host: [], guest: [] }
const visit = (a) => '[data-visit="visit:' + a + '"]'
const press = (p, q) => (p === host ? p.click(q) : p.tap(q))
const act = (p, a) => press(p, '[data-act="' + a + '"]')
const input = async (p, nick, url) => {
  p.setDefaultTimeout(11500)
  p.on('pageerror', (e) => {
    if (!e.stack?.includes('/@vite/client')) errors.push([name(p), e.message])
  })
  p.on('websocket', (w) => {
    if (!w.url().includes('sessionId=')) return
    w.on('framereceived', (f) => stats[name(p)].push(f.payload.length))
  })
  await p.goto(url.toString(), { waitUntil: 'domcontentloaded' })
  if (p === host) await p.click('[data-go=host]')
  await p.fill('#nick', nick)
  await act(p, 'enter')
  await p.waitForSelector('#roomcode')
  await p.waitForSelector('[data-act=style]:enabled', { timeout: 35000 })
  await observe(p)
}
// Observe the view consumed by the game without changing inputs.
const observe = (p) =>
  p.evaluate(async () => {
    const src = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/drive.ts'))
    const { Controls } = await import(src.name)
    const active = Controls.prototype.active
    Controls.prototype.active = function () {
      window.ctrl = this
      return active.call(this)
    }
  })
const conditions = async (p) =>
  p.evaluate(() => {
    const u = window.ctrl,
      s = u?.state,
      w = s?.world,
      c = w?.city
    return [
      u?.me,
      u?.use,
      w?.step,
      w?.van.x,
      w?.van.z,
      w?.people[u?.me]?.seat,
      w?.festival?.kind,
      w?.festival?.elapsed,
      c?.sessions?.length,
      s?.sus,
    ]
  })
try {
  await input(host, 'Driver', new URL('?scenario=251&seed=129', base))
  const code = await host.textContent('#roomcode')
  await input(guest, 'Shooter', new URL('?room=' + code, base))
  await act(guest, 'ready')
  await act(host, 'ready')
  await act(host, 'start')
  for (const p of pages) await p.waitForFunction(() => window.ctrl?.state?.world?.step === 'road')
  await host.keyboard.down('w')
  await guest.waitForFunction(() => window.ctrl.use === 'visit:enter')
  await host.keyboard.up('w')
  await host.keyboard.down('Space')
  await host.waitForTimeout(470)
  await host.keyboard.up('Space')
  await guest.tap('#use')
  await guest.waitForSelector('#roomTools')
  await guest.tap('#use')
  await guest.waitForSelector('#roomService')
  await guest.tap(visit('solo'))
  await guest.waitForSelector('#festival')
  await capture('ready')
  const a = await conditions(host),
    b = await conditions(guest)
  assert.equal(a[2], 'road')
  assert.equal(a[6], undefined)
  assert.equal(b[2], 'activity')
  assert.equal(b[5], -1)
  await host.keyboard.down('w')
  await Promise.all([
    guest.waitForFunction((t) => window.ctrl.state.world.festival?.elapsed >= Math.max(350, t + 600), b[7]),
    host.waitForFunction((x) => window.ctrl.state.world.van.x >= x + 15, a[3]),
  ])
  await host.keyboard.up('w')
  const c = await conditions(host),
    d = await conditions(guest)
  assert.ok(c[3] > a[3] + 12, 'Driver should be moving during the game')
  assert.ok(d[7] > b[7] + 250, 'The game clock should advance during a drive')
  assert.ok(Math.abs(c[3] - d[3]) < 10)
  assert.equal(c[6], undefined)
  await capture('playing')
  await host.keyboard.down('Space')
  await guest.waitForTimeout(700)
  await host.keyboard.up('Space')
  await guest.reload({ waitUntil: 'domcontentloaded' })
  await guest.waitForSelector('#festival', { timeout: 15000 })
  await observe(guest)
  await guest.waitForFunction(() => window.ctrl?.state.world?.festival?.elapsed > 0)
  const after = await conditions(guest)
  assert.equal(after[0], d[0])
  assert.equal(after[6], d[6])
  assert.ok(after[7] > d[7], 'A refresh must resume the same game, not start another')
  console.log('Phone rejoined basketball at', after[7], 'ms')
  await guest.waitForTimeout(640)
  await image(guest, 'rejoined')
  await guest.tap('[data-visit="confirm"]')
  await guest.tap(visit('quit'))
  await guest.waitForSelector('#roomTools')
  await guest.tap(visit('leave'))
  await guest.waitForSelector('#venueHud', { state: 'detached' })
  await guest.waitForTimeout(530)
  const e = await conditions(guest)
  assert.equal(e[2], 'road')
  assert.equal(e[5], -1)
  assert.equal(e[6], undefined)
  await capture('apart')
  assert.equal(await guest.evaluate(() => localStorage.getItem('kvs.night.host')), null)
  await host.waitForFunction(() => !!localStorage.getItem('kvs.night.host'))
  for (const [page, data] of Object.entries(stats)) {
    console.log(page, data.length, 'packets, largest', Math.max(...data), 'bytes')
    assert.ok(data.length > 20)
  }
  console.log('Views during drive', c, d)
  assert.deepEqual(errors, [])
} catch (e) {
  for (const p of pages) console.log(name(p), await conditions(p), (await p.innerText('body')).slice(0, 270))
  console.error(errors.slice(0, 2))
  await capture('failed')
  throw e
} finally {
  await browser.close()
}
