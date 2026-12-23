import { play } from './route.ts'

import { Client } from '@colyseus/sdk'
import assert from 'node:assert/strict'
const endpoint = process.env.BASE || 'http://127.0.0.1:4382'
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function connect(code?: string, key?: string) {
  const api = new Client(endpoint)
  const opt = { nick: 'Buddy', token: key, seed: 12 }
  const r = code ? await api.joinById(code, opt) : await api.create('crew', opt)
  const m: any = { r, token: key, id: '', s: null, phases: new Set<string>() }
  r.onMessage('welcome', (u: any) => (m.token = u.token))
  r.onMessage('state', (u: any) => {
    m.id = u.me
    m.s = u.s
    m.phases.add(u.s.phase)
    m.now = u.now
  })
  r.onMessage('pong', () => {})
  r.onMessage('checkpoint', () => {})
  r.onMessage('lease', () => {})
  m.send = (type: string, value?: any) => r.send('act', { type, value, epoch: m.s?.epoch, at: m.now })
  await until(() => m.s && m.token)
  return m
}
async function until(f: () => any, timeout = 4500) {
  const t = Date.now()
  while (!f()) {
    if (Date.now() - t > timeout) throw Error('Timed out: ' + f)
    await delay(28)
  }
}

import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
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
const page = await browser.newPage({ viewport: { width: 1360, height: 820 } })
const errors: string[] = []
page.on('pageerror', (e) => {
  if (!errors.includes(e.message)) console.log('page error', e.message)
  errors.push(e.message)
})
const a = await connect()
await page.goto(endpoint + '/?room=' + a.r.roomId)
await page.waitForFunction(() => document.body.dataset.models === '6')
const night = 6
a.send('option', { night })
a.send('option', 'full')
a.send('option', 'quick')
a.send('ready')
await until(() => a.s.full && a.s.quick && a.s.night === night && a.s.players[0].ready)
a.send('start')
await until(() => a.s.phase === 'WORLD')
let seq = 0,
  last = '',
  start = Date.now()
const grabbed = new Set<string>()
const timer = setInterval(
  () => {
    const w = a.s.world,
      p = w.people[0]
    if (a.s.phase === 'WORLD') a.send('control', play(a.s, 0, ++seq, a.now))
    if (a.s.phase === 'DRAFT' && a.s.turn === a.id) a.send('draft', a.s.hand[0])
    const key = [w.stop, w.step, p.seat, p.kart, p.inside, p.ring?.kind, a.s.players[0].caught].join('/')
    if (last !== key || (seq % 270 === 0 && a.s.phase === 'WORLD')) {
      console.log(
        Math.round((Date.now() - start) / 1000),
        key,
        p.x.toFixed(1),
        p.z.toFixed(1),
        w.people.map((q: any) => [q.seat, +q.inside].join(':')).join(' '),
      )
      last = key
    }
  },
  // The room accepts 30 actions per real second, even at accelerated simulation speeds.
  Math.max(38, Math.round(58 / (Number(process.env.GAME_SPEED) || 1))),
)
try {
  await page.fill('#nick', 'Photographer')
  await page.locator('[data-act=enter]').click()
  await page.waitForSelector('#fp')
  while (Date.now() - start < 2100000 / (Number(process.env.GAME_SPEED) || 1)) {
    const w = a.s.world,
      p = w.people[0]
    const shot = ['WEDDING', 'RECAP', 'MORNING'].includes(a.s.phase)
      ? a.s.phase
      : w.step === 'road' && w.van.x > 15
        ? 'travel' + w.stop
        : w.step === 'grid' && p.kart >= 0 && w.trackStart
          ? 'grid'
          : w.step === 'grid' && p.kart >= 0
            ? 'kartseat'
            : w.step === 'grid' && p.z > -23
              ? 'pit'
              : w.step === 'race' && p.gate > 3
                ? 'race'
                : w.step === 'places'
                  ? 'rank' + w.stop
                  : w.step === 'prizes'
                    ? 'bag' + w.stop
                    : w.step === 'activity' && p.inside && w.goal && a.now - w.goal > 1400
                      ? 'play' + w.stop
                      : w.step === 'activity' && p.z > -20.2
                        ? 'counter' + w.stop
                        : w.step === 'house' && p.z > -18
                          ? 'house'
                          : w.step === 'return' && p.seat < 0 && p.z > -20 && w.stop % 2
                            ? 'pickup' + w.stop
                            : w.step === 'return' && p.seat < 0 && p.z < -26
                              ? 'back' + w.stop
                              : w.step === 'park' && p.seat < 0
                                ? 'entry'
                                : ''
    if (shot && !grabbed.has(shot)) {
      grabbed.add(shot)
      await page.screenshot({ path: '.tmp/QA/' + shot + '.jpg', quality: 87 })
    }
    if (a.s.phase === 'RECAP') break
    await delay(128)
  }
  assert.equal(a.s.phase, 'RECAP')
  assert.equal(a.s.players[0].gear.length, night)
  assert.equal(a.s.players[0].history.length, night)
  assert.equal(new Set(a.s.world.city.done).size, night)
  assert.deepEqual(errors, [])
  console.log('Finished route', a.s.group, a.s.players[0].history, Array.from(grabbed))
} finally {
  clearInterval(timer)
  await browser.close()
  await a.r.leave()
}
process.exit(0)
