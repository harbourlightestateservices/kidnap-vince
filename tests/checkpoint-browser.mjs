// Solo saves originate in a staged free-roam game. Hosted runs read only the
// test crew's real signed checkpoint from shared-night, never a user's data.
import { launch, solo } from './solo-lab.mjs'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const site = new URL(process.env.BASE || 'http://127.0.0.1:4760/').origin
const production = site === 'https://kidnap-vince.vercel.app'
const hosted = production || process.env.HOST_SAVE === '1'
if (!production) assert.equal(new URL(site).hostname, '127.0.0.1')
const storageName = hosted ? 'kvs.night.host' : 'kvs.night.solo'
const browser = await launch()
const size = '390x844'
const errors = []
await mkdir('.tmp/continue', { recursive: true })
let p
try {
  let events = 1,
    total = 11,
    cash = 0
  if (hosted) {
    const save = JSON.parse(
      await readFile('.tmp/qa/' + (production ? 'production' : 'development') + '-resume.json', 'utf8'),
    )
    assert(typeof save.data === 'string' && save.events > 0)
    events = save.events
    total = save.total
    p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    await p.goto(site, { waitUntil: 'domcontentloaded' })
    await p.evaluate(
      ({ key, save }) =>
        localStorage.setItem(key, JSON.stringify({ ...save, savedAt: Date.now(), room: 'BEFORE' })),
      { key: storageName, save },
    )
  } else {
    const fixture = await solo(browser, size, { name: 'continue', seed: 349 })
    p = fixture.p
    await p.evaluate(async () => {
      const r = window.practiceRoom,
        g = r.game,
        t = g.street,
        w = t.w
      delete w.hunt
      delete w.chase
      const { completeEvent, departCity } = await import('/server/city.ts')
      w.join = true
      w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
      t.convoy.start()
      w.stop = 6
      g.s.order = g.s.players.map((a) => a.id)
      completeEvent(t)
      departCity(w)
      t.step('road')
      t.syncSeats()
      g.s.players[0].cash = 73
      g.s.players[0].bag = [32]
      r.save(true)
      r.save(true)
      r.setPaused(true)
    })
    cash = 73
    await p.waitForFunction(
      (k) => JSON.parse(localStorage.getItem(k + '.previous'))?.events === 1,
      storageName,
    )
    // Interrupt the last write. Only the actual backup should be readable.
    await p.evaluate((k) => {
      window.practiceRoom.leave()
      localStorage.setItem(k, '{')
    }, storageName)
    errors.push(...fixture.errors)
  }
  p.on('pageerror', (e) => {
    if (!e.stack?.includes('/@vite/client')) errors.push(e.message)
  })
  p.setDefaultTimeout(60000)
  await p.reload({ waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6')
  if (!hosted) assert.equal(await p.evaluate((k) => localStorage.getItem(k), storageName), '{')
  await p.tap(hosted ? '[data-go="host"]' : '[data-go="solo"]')
  await p.fill('#nick', 'Harbour')
  const resume = p.locator('.continueNight')
  await resume.waitFor()
  assert.match(await resume.innerText(), events === total ? /head home/i : new RegExp(events + '/' + total))
  await p.screenshot({ path: '.tmp/continue/' + (hosted ? 'host' : 'solo') + '-resume.jpg', quality: 91 })
  await resume.tap()
  await p.locator('.resumeBrief').waitFor()
  assert.match(await p.locator('.resumeBrief').innerText(), new RegExp(events + '/' + total))
  if (hosted) {
    assert.match(await p.locator('.lobby').innerText(), /private room/i)
    assert.notEqual(await p.textContent('#roomcode'), 'BEFORE')
  }
  await p.tap('[data-act="ready"]')
  await p.tap('[data-act="start"]')
  await p.locator('#fp').waitFor()
  await p.waitForFunction(
    ({ k, hosted }) => {
      const raw = localStorage.getItem(k)
      if (!raw || raw === '{') return false
      const x = JSON.parse(raw)
      return x && (hosted ? x.room !== 'BEFORE' && typeof x.data === 'string' : x.data?.format === 1)
    },
    { k: storageName, hosted },
  )
  const actual = await p.evaluate((k) => {
    const save = JSON.parse(localStorage.getItem(k))
    return [save.events, save.total, save.data?.state?.players[0].cash, save.data?.state?.players[0].bag]
  }, storageName)
  assert.equal(actual[0], events)
  assert.equal(actual[1], total)
  if (!hosted) {
    assert.equal(actual[2], cash)
    assert.deepEqual(actual[3], [32])
  }
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    hosted ? 'Private signed checkpoint' : 'Solo backup after interrupted write',
    events,
    '/',
    total,
    'opened Continue, rejoined the street and saved again.',
  )
} catch (e) {
  if (p) await p.screenshot({ path: '.tmp/continue/fail.jpg', quality: 91 }).catch(() => {})
  console.log(errors)
  throw e
} finally {
  await browser.close()
}
