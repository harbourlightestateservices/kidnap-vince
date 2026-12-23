// Exercise the real public UI in separately partitioned browsers. No state
// setters or hidden game API. Only the final member uses Join the crew.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launch } from './solo-lab.mjs'
const base = new URL(process.env.BASE || 'http://127.0.0.1:4764/').origin
const browser = await launch()
const seats = ['Brandon', 'Dominic', 'Brody', 'Cameron', 'Grant', 'Vince']
const dims = [
  [900, 540],
  [360, 740],
  [740, 360],
  [800, 510],
  [375, 667],
  [390, 844],
]
const screenshots = '.tmp/crew-render/'
await mkdir(screenshots, { recursive: true })
const errors = [],
  crew = []
const timeout = 90000
const wait = (p, s) => p.locator(s).first().waitFor({ state: 'visible' })
const hit = (p, sel) => (p.touch ? p.tap(sel) : p.click(sel))
const act = (p, k) => hit(p, '[data-act="' + k + '"]')
const me = async (p) => p.getAttribute('#ui', 'data-me')
const shot = async (p, label) =>
  p.screenshot({ path: screenshots + label + '.jpg', quality: 86, timeout: 60000 })
const data = (p) =>
  p.evaluate(() => {
    const canvas = document.getElementById('world')
    if (!canvas || !canvas.width || !canvas.height) return null
    const gl = canvas.getContext('webgl2')
    const c = document.createElement('canvas')
    c.width = 18
    c.height = 14
    const ctx = c.getContext('2d')
    ctx.drawImage(canvas, 0, 0, 18, 14)
    const pixels = new Uint32Array(ctx.getImageData(0, 0, 18, 14).data.buffer)
    return {
      cols: new Set(pixels).size,
      alive: !gl.isContextLost(),
      w: canvas.width,
      h: canvas.height,
      n: window.drawCounter,
      tx: window.tx,
    }
  })
// Check the actual on-screen hunt countdown. Two idle moped drivers are
// still at the same starting light. Suspending one tab must not suspend
// the other or replay several seconds of old countdowns on resume.
async function pausePhone(phone, other) {
  const goal = async (p) =>
    p.evaluate(() => {
      const t = document.getElementById('goal')?.textContent
      const sec = t?.match(/(\d+)\s*s$/)
      return sec ? Number(sec[1]) : null
    })
  const session = await phone.context().newCDPSession(phone)
  const start = await Promise.all([goal(phone), goal(other)])
  assert(
    start.every((x) => x > 10),
    'Expected two active driver clocks ' + JSON.stringify(start),
  )
  try {
    await session.send('Page.setWebLifecycleState', { state: 'frozen' })
    await other.waitForTimeout(4400)
    const live = await goal(other)
    assert(live !== null && start[1] - live >= 3, 'Other driver stopped during suspension')
  } finally {
    await session.send('Page.setWebLifecycleState', { state: 'active' })
    await session.detach()
  }
  await other.waitForTimeout(1200)
  const thawed = await Promise.all([goal(phone), goal(other)])
  console.log('Paused driver and active driver countdowns', start, thawed)
  assert(
    thawed.every((x) => x !== null && x > 0) && Math.abs(thawed[0] - thawed[1]) <= 1,
    'Resumed driver fell behind',
  )
}
let code = ''
async function open(i) {
  const [width, height] = dims[i],
    isMobile = i !== 0 && i !== 3
  const p = await browser.newPage({ hasTouch: isMobile, isMobile, viewport: { width, height } })
  crew.push(p)
  p.touch = isMobile
  p.setDefaultTimeout(timeout)
  p.on('pageerror', (e) => {
    if (!e.stack?.includes('/@vite/client')) errors.push([i, e.message.slice(0, 220)])
  })
  p.on('crash', () => errors.push([i, 'tab crashed']))
  await p.addInitScript(() => {
    window.drawCounter = window.tx = 0
    const proto = WebGL2RenderingContext.prototype
    const fn = proto.clear
    proto.clear = function (...args) {
      window.drawCounter++
      return fn.apply(this, args)
    }
    const ws = WebSocket.prototype.send
    WebSocket.prototype.send = function (...args) {
      window.tx++
      return ws.apply(this, args)
    }
    localStorage.setItem('kvs.settings', JSON.stringify({ low: true, music: 0, voices: 0, effects: 0 }))
  })
  await p.goto(code ? base + '/?room=' + code : base, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6')
  if (i) {
    await wait(p, '#joincode')
    assert.equal(await p.inputValue('#joincode'), code)
  } else await hit(p, '[data-go=host]')
  await p.fill('#nick', 'Night ' + (i + 1))
  await act(p, 'enter')
  if (i === 5) {
    await wait(p, '#standins summary')
    await hit(p, '#standins summary')
    await shot(p, 'late-seat')
    await hit(p, '[data-standin=Vince]')
    await p.waitForFunction(() => document.getElementById('ui').dataset.me === 'Vince')
  } else {
    await wait(p, '#roomcode')
    if (!code) code = await p.textContent('#roomcode')
    assert.equal(await p.textContent('#roomcode'), code)
  }
  assert.equal(await me(p), seats[i])
  console.log('Connected', i + 1, seats[i], width, height)
  return p
}
try {
  for (let i = 0; i < 5; i++) await open(i)
  const host = crew[0]
  await act(host, 'quick')
  await wait(host, '#quickride')
  await host.selectOption('#quickride', '2')
  for (const p of crew) {
    await p.waitForFunction(() => document.querySelector('#quickride')?.value === '2')
    await act(p, 'ready')
  }
  // Join from the share link after the five drivers leave the lobby.
  await act(host, 'start')
  await Promise.all(crew.slice(0, 5).map((p) => wait(p, 'body[data-screen=WORLD]')))
  await open(5)
  assert.deepEqual(await Promise.all(crew.map(me)), seats)
  await Promise.all(crew.map((p) => wait(p, '#fp')))
  console.log('Late join from portrait phone succeeded')
  await pausePhone(crew[1], crew[2])
  const first = await Promise.all(crew.map(data))
  await host.keyboard.down('w')
  await host.waitForTimeout(1800)
  await host.keyboard.up('w')
  await Promise.all([shot(crew[0], 'host'), shot(crew[2], 'phone-wide'), shot(crew[5], 'target')])
  const after = await Promise.all(crew.map(data))
  console.log('Six rendered views', JSON.stringify(after))
  for (let i = 0; i < 6; i++) {
    const a = after[i],
      b = first[i]
    assert(a?.alive && a.cols > 15, 'Lost picture for ' + seats[i])
    assert(a.n > b.n, 'No new draw for ' + seats[i])
    assert(a.tx > b.tx, 'No new inputs for ' + seats[i])
  }
  const mobile = crew[1]
  await mobile.reload({ waitUntil: 'domcontentloaded' })
  await wait(mobile, 'body[data-screen=WORLD]')
  await mobile.waitForFunction(() => document.body.dataset.models === '6')
  assert.equal(await me(mobile), seats[1])
  await shot(mobile, 'phone-back')
  assert.deepEqual(await Promise.all(crew.map(me)), seats)
  assert.deepEqual(errors, [])
  console.log('Six live players, touch and pointer input, six distinct views and phone refresh passed')
} catch (e) {
  console.log('Errors', errors.slice(-6))
  for (const p of crew)
    console.log(
      await p
        .evaluate(() => [
          document.body.dataset.screen,
          document.querySelector('#ui')?.dataset.me,
          document.body.innerText.slice(0, 120),
        ])
        .catch(() => false),
    )
  await Promise.allSettled(crew.map((p, i) => shot(p, 'problem-' + i)))
  throw e
} finally {
  await browser.close()
}
