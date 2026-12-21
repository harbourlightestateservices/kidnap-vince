// Run against the production build. A spectator measures server state independently.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { Client } from '@colyseus/sdk'
import { mkdir } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
const base = process.env.BASE || 'http://127.0.0.1:4382'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--enable-gpu', '--no-first-run', '--disable-background-timer-throttling'],
})
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1,
})
p.setDefaultTimeout(8500)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const touch = await p.context().newCDPSession(p)
const fingers = new Map()
const send = (type) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] })
const start = async (id, x, y) => {
  fingers.set(id, { id, x, y })
  await send('touchStart')
}
const move = async (id, x, y) => {
  fingers.set(id, { id, x, y })
  await send('touchMove')
}
const end = async (id) => {
  // CDP takes the changed touch here, not the fingers remaining on the screen.
  const finger = fingers.get(id)
  fingers.delete(id)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [finger] })
}
const mid = async (selector) => {
  const b = await p.locator(selector).first().boundingBox()
  assert.ok(b, 'Missing ' + selector)
  return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]
}
const tap = (s) => p.tap(s)
const path = '.tmp/QA/touch/'
await mkdir(path, { recursive: true })
const shot = async (name) => p.screenshot({ path: path + name + '.jpg', quality: 86 })
const until = async (check, ms = 4000) => {
  const deadline = Date.now() + ms
  while (!check()) {
    if (Date.now() > deadline) throw Error('Timed out ' + check)
    await wait(20)
  }
}
let observer, w, now
const successfulSweeps = new Set()
const me = () => w.people[0]
try {
  await p.goto(base + '/?seed=7', { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 45000 })
  await tap('[data-go=host]')
  await p.fill('#nick', 'Touch test')
  await tap('[data-act=enter]')
  const code = await p.innerText('#roomcode')
  await tap('[data-act=quick]')
  await tap('[data-act=ready]')
  await tap('[data-act=start]')
  await p.waitForSelector('#fp.touch')
  observer = await new Client(base).joinById(code, { nick: 'Observer' })
  observer.reconnection.enabled = false
  observer.onMessage('welcome', () => {})
  observer.onMessage('state', (m) => {
    now = m.now
    w = m.s.world
    const vince = w?.people[5].ring
    if (vince?.kind === 'vince' && vince.hits > 0) successfulSweeps.add(vince.id)
  })
  await until(() => w)
  await wait(330)
  assert.equal(w.step, 'hunt')
  assert.equal(me().seat, 0)
  await shot('hunt')
  await tap('#pack')
  await p.waitForSelector('#contents')
  await shot('pack')
  await tap('#pack')
  const meters = await p.locator('#stats [role=meter]').evaluateAll((els) => els.map((el) => el.ariaValueMax))
  assert.deepEqual(meters, ['100', '12', '100'])
  assert.equal(await p.locator('#buzz').getAttribute('aria-valuenow'), '0')
  const gasAt = await mid('[data-role=KeyW]')
  const assistAt = await mid('#use')
  assert.ok(assistAt[0] < 180 && gasAt[0] > 210, 'Hold assist and gas with opposite thumbs')
  await start(8, ...gasAt)
  await start(9, ...assistAt)
  await until(() => w.van.x < 65, 15500)
  await shot('marker')
  await until(() => w.hunt?.parked[0], 25000)
  await end(9)
  await end(8)
  await p.waitForSelector('#use:has-text("Get out")')
  await shot('arrived')
  await tap('#use')
  await until(() => w.chase && me().seat < 0)
  await wait(760)
  console.log('Touch driving, live marker, parking and dismount passed')
  // The live plaza and Vince's initial position vary. Face up the pavement
  // with a real camera swipe before measuring forward and backward travel.
  for (let n = 0; n < 4 && Math.abs(me().yaw - 0.36) > 0.12; n++) {
    const dx = Math.min(88, Math.max(-130, (0.36 - me().yaw) / 0.0086))
    await start(12, 280, 380)
    await move(12, 280 + dx, 380)
    await end(12)
    await wait(225)
  }
  if (process.argv.includes('--props')) {
    await tap('#pocket [data-role^=pick]')
    await until(() => me().held >= 0)
    const item = me().held
    await p.waitForSelector('[data-role=drop]')
    const [dx, dy] = await mid('[data-role=drop]')
    const at = me().z
    await start(2, dx, dy)
    await move(2, dx, dy + 50)
    await until(() => me().z > at + 0.12, 1800)
    await end(2)
    await wait(180)
    assert.equal(me().held, item)
    await tap('[data-role=drop]')
    await until(() => me().held === -1)
    await p.waitForSelector('#pocket [data-role^=pick]')
    const [x, y] = await mid('#pocket [data-role^=pick]')
    const z = me().z
    await start(1, x, y)
    await move(1, x, y - 50)
    await until(() => me().z < z - 0.18, 1800)
    await end(1)
    await wait(250)
    assert.equal(me().held, -1)
    console.log('Dragging over pickup/drop moved, tapping collected and dropped the item')
  } else {
    await shot('opening')
    const x0 = me().x,
      z0 = me().z,
      y0 = me().yaw,
      p0 = me().pitch
    const [x, y] = await mid('#joystick')
    await start(1, x, y)
    await move(1, x + 3, y - 3)
    await wait(440)
    await end(1)
    await wait(150)
    const drift = Math.hypot(me().x - x0, me().z - z0)
    const here = me().z
    const before = me().held
    await start(2, 132, 684)
    await move(2, 136, 628)
    await until(() => me().z < here - 0.48, 1600)
    await shot('walking')
    const forward = here - me().z,
      tilt = me().pitch - p0
    console.log('3px drift', drift, 'off-stick forward', forward, 'pitch change', tilt)
    assert.equal(me().held, before, 'A movement swipe must not pick up a prop')
    assert.ok(drift < 0.015, 'Minor thumb jitter should not move player')
    assert.ok(forward > 0.45 && Math.abs(tilt) < 0.01, 'Lower left region should move without looking')
    await start(3, 287, 416)
    await move(3, 353, 426)
    const swipeStart = Date.now()
    await until(() => me().yaw - y0 > 0.36, 1600)
    console.log('Swipe observed after', Date.now() - swipeStart, 'ms')
    assert.ok(me().yaw - y0 > 0.36 && Math.abs(me().pitch - p0) < 0.04, 'Independent right thumb yaw')
    const turning = { x: me().x, z: me().z }
    await end(3)
    await until(() => Math.hypot(me().x - turning.x, me().z - turning.z) > 0.14, 900)
    assert.ok(me().speed > 0, 'Left thumb still walking after releasing the right')
    await end(2)
    await until(() => me().speed < 0.01, 1600)
    const stop = me().z
    await wait(240)
    assert.ok(Math.abs(me().z - stop) < 0.02, 'Release should stop moving')
    console.log('Two fingers walk and look independently, release stops movement')
    // The production client receives a random game seed. An NPC Vince can
    // legitimately win the timed check, even when the finger stays down.
    for (let attempt = 0; attempt < 5 && w.chase; attempt++) {
      await start(4, ...(await mid('#use')))
      await start(5, x, y)
      await move(5, x, y - 56)
      await until(() => w.chase?.holder === 0, 9000)
      const v = w.people[5],
        check = v.ring.id
      await end(5)
      if (!attempt) await shot('tracking')
      await until(() => !w.chase || w.chase.holder !== 0, 6500)
      await end(4)
      if (w.chase) {
        assert.ok(successfulSweeps.has(check), 'Lost grip without a successful Vince sweep')
        assert.equal(w.people[5].escapes, (v.escapes || 0) + 1)
        console.log('Vince escaped check', check, 'tracking again')
      }
    }
    assert.ok(!w.chase, 'Unable to catch Vince in five grabs')
    console.log('Held Grab tracked Vince until the server confirmed capture')
    await until(() => me().stamp <= now)
    await tap('[data-role=more]')
    await tap('[data-role=crouch]')
    await until(() => me().stance === 'crouch')
    await tap('[data-role=more]')
    await tap('[data-role=crouch]')
    await until(() => !me().stance)
    await tap('[data-act=settings]')
    await p.check('[data-setting=bigButtons]')
    await shot('settings')
    await tap('[data-act=close]')
    await p.waitForSelector('#fp.large')
    await p.setViewportSize({ width: 320, height: 568 })
    await wait(160)
    await tap('[data-role=more]')
    await shot('compact')
    await p.setViewportSize({ width: 844, height: 390 })
    await wait(220)
    await shot('wide')
    await tap('[data-role=centre]')
    const [u, v] = await mid('#joystick')
    await start(6, u, v)
    await move(6, u, v - 60)
    await wait(240)
    await p.setViewportSize({ width: 390, height: 844 })
    await until(() => me().speed < 0.01, 1600)
    const rest = { x: me().x, z: me().z }
    await wait(280)
    assert.ok(Math.hypot(rest.x - me().x, rest.z - me().z) < 0.01, 'Rotation should neutralize the stick')
    await end(6)
    console.log('Crouch, stand, large controls, compact view and rotation release passed')
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(w?.step, w?.van, me()?.x, me()?.z, me()?.yaw, errors)
  await shot('failure')
  throw e
} finally {
  await observer?.leave()
  await browser.close()
}
