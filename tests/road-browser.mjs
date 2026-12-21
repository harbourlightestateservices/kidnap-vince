import { mkdir } from 'node:fs/promises'
await mkdir('.tmp/QA', { recursive: true })
import { chromium } from 'playwright'
import { Client } from '@colyseus/sdk'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:4382'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--no-first-run',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    ...(process.env.GPU !== '0'
      ? ['--enable-gpu']
      : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']),
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = []
function check(p) {
  p.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
}
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }
const a = await browser.newPage({ viewport: { width: 1360, height: 820 } })
check(a)
const click = async (p, sel) => {
  const b = p.locator(sel).first()
  await b.waitFor({ timeout: 12000 })
  if (p === a) await b.click({ timeout: 7000 })
  else await b.tap({ timeout: 7000 })
}
const snap = async (p, n) => p.screenshot({ path: '.tmp/QA/' + n + '.jpg', quality: 86, timeout: 16000 })
const task = (page, text, timeout = 12000) =>
  page.locator('#task').filter({ hasText: text }).waitFor({ timeout })
const prompt = (page, text, timeout = 5000) =>
  page.waitForFunction(
    ({ selector, text }) => {
      const el = document.querySelector(selector)
      return !el?.hidden && el?.textContent.includes(text)
    },
    { selector: page === a ? '#action' : '#use', text },
    { polling: 40, timeout },
  )

// Browser tests send ordinary key and pointer events. For moving targets,
// release the control on a visible prompt rather than assuming a frame rate.
async function walk(page, direction, until) {
  if (page === a) {
    await page.keyboard.down(direction)
    try {
      await until()
    } finally {
      await page.keyboard.up(direction)
    }
    return
  }
  await hold(page, '#joystick', direction === 'a' ? -48 : 0, direction === 'w' ? -48 : 0, until)
}
async function hold(page, selector, xMove, yMove, until) {
  const touch = await page.context().newCDPSession(page)
  const b = await page.locator(selector).boundingBox({ timeout: 2500 })
  assert.ok(b, 'Missing control ' + selector)
  const x = b.x + b.width / 2,
    y = b.y + b.height / 2
  const send = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', [{ x, y }])
  try {
    if (xMove || yMove) await send('touchMove', [{ x: x + xMove, y: y + yMove }])
    if (typeof until === 'number') await page.waitForTimeout(until)
    else await until()
  } finally {
    await send('touchEnd', [])
    await touch.detach()
  }
}
async function pickup(page, passenger) {
  await task(page, 'Find Vince')
  await snap(page, page === a ? 'hunt' : 'huntM')
  await page.keyboard.down('w')
  await page.keyboard.down('e')
  try {
    await prompt(page, 'Get out', 36000)
  } finally {
    await page.keyboard.up('e')
    await page.keyboard.up('w')
  }
  await page.keyboard.press('e')
  if (passenger) {
    await prompt(passenger, 'Get out')
    await click(passenger, '#use')
  }
  await task(page, 'Catch Vince')
  await page.waitForTimeout(690)
}
async function catchVince(page) {
  await task(page, 'Catch Vince')
  await walk(page, 'w', async () => {
    const tracker = page === a ? setInterval(() => page.keyboard.press('q').catch(() => {}), 150) : null
    try {
      await prompt(page, 'grab Vince', 8300)
    } finally {
      if (tracker) clearInterval(tracker)
    }
  })
  if (page === a) await page.keyboard.down('e')
  async function grip() {
    await page.locator('#struggle').waitFor({ timeout: 3200 })
    await snap(page, page === a ? 'curb' : 'grabM')
    await task(page, 'Find a seat')
  }
  if (page === a) {
    try {
      await grip()
    } finally {
      await page.keyboard.up('e')
    }
  } else await hold(page, '#use', 0, 0, grip)
  console.log('Chase won', page === a ? 'keyboard' : 'touch')
}
// Use positions from an ordinary spectator connection to choose keys, since
// Vince's movement determines the driver's heading at the end of a chase.
async function crossPlaza(page) {
  const viewer = await new Client(base).joinById(
    await page.evaluate(() => JSON.parse(sessionStorage.getItem('kvs.join')).code),
    { nick: 'Test spectator' },
  )
  viewer.reconnection.enabled = false
  let pos
  viewer.onMessage('welcome', () => {})
  viewer.onMessage('state', (m) => {
    pos = m.s.world?.people[0]
  })
  const down = new Set()
  try {
    const limit = Date.now() + 10000
    for (const [x, z] of [
      [2.2, -4.7],
      [-2.7, -4.4],
    ]) {
      while (true) {
        if (Date.now() > limit) throw Error('Could not cross plaza')
        if (!pos) {
          await page.waitForTimeout(30)
          continue
        }
        const dx = x - pos.x,
          dz = z - pos.z
        if (Math.hypot(dx, dz) < 0.45) break
        const sine = Math.sin(pos.yaw),
          cosine = Math.cos(pos.yaw)
        const ahead = dx * sine - dz * cosine,
          right = dx * cosine + dz * sine
        for (const [key, wanted] of Object.entries({
          w: ahead > 0.25,
          s: ahead < -0.25,
          d: right > 0.25,
          a: right < -0.25,
        })) {
          if (wanted && !down.has(key)) {
            await page.keyboard.down(key)
            down.add(key)
          }
          if (!wanted && down.has(key)) {
            await page.keyboard.up(key)
            down.delete(key)
          }
        }
        await page.waitForTimeout(55)
      }
    }
  } finally {
    for (const k of down) await page.keyboard.up(k)
    await viewer.leave()
  }
}
async function board(page, driver) {
  const aim = () => (page === a ? page.keyboard.press('q') : click(page, '#partyActions [data-role=centre]'))
  const use = () => (page === a ? page.keyboard.press('e') : click(page, '#use'))
  if (driver && page !== a) {
    // A chase can end at different angles. Follow the touch goal with both thumbs.
    const pad = await page.context().newCDPSession(page)
    const finger = async (id, selector) => {
      const r = await page.locator(selector).boundingBox()
      return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    const aimFinger = await finger(1, '#partyActions [data-role=centre]')
    const stick = await finger(2, '#joystick')
    try {
      await pad.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [aimFinger, stick] })
      await pad.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [aimFinger, { ...stick, y: stick.y - 54 }],
      })
      await prompt(page, 'Open door', 8200)
    } finally {
      await pad.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await pad.detach()
    }
  } else if (driver) {
    await crossPlaza(page)
  }
  if (page === a) {
    await aim()
    // Re-aim along the approach instead of relying on a fixed turn after the chase.
    await walk(page, 'w', async () => {
      const steer = setInterval(() => page.keyboard.press('q').catch(() => {}), 250)
      try {
        await prompt(page, 'Open door', 7500)
      } finally {
        clearInterval(steer)
      }
    })
  } else if (!driver) {
    await aim()
    await walk(page, 'w', () => prompt(page, 'Open door'))
  }
  await page.waitForTimeout(180)
  await aim()
  await prompt(page, 'Open door')
  await use()
  await prompt(page, driver ? 'driver' : 'passenger')
  if (page === a) await snap(page, 'door')
  await page.waitForTimeout(460)
  await use()
  await task(page, /Waiting for the crew|Drive to|Riding with/)
  console.log('Boarded', driver ? 'driver' : 'passenger', await page.innerText('#goal'))
}
try {
  await a.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await a.waitForSelector('[data-go=solo]', { timeout: 5000 })
  await a.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 20000 })
  await a.waitForTimeout(700)
  console.log('Desktop ready + 700ms', await a.evaluate(() => Math.round(performance.now())))
  await snap(a, 'menu')
  const b = await browser.newPage(phone)
  check(b)
  await b.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await b.waitForSelector('[data-go=solo]')
  await b.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 55000 })
  await b.waitForTimeout(460)
  await snap(b, 'phone')
  console.log('Phone rendered', await b.evaluate(() => Math.round(performance.now())))
  await click(a, '[data-go=host]')
  await a.fill('#nick', 'Dom')
  await click(a, '[data-act=enter]')
  await a.waitForSelector('#roomcode')
  const code = (await a.locator('#roomcode').innerText()).trim()
  console.log('Code', code)
  await click(b, '[data-go=join]')
  await b.fill('#nick', 'Touch')
  await b.fill('#joincode', code)
  await click(b, '[data-act=enter]')
  await b.waitForSelector('#roomcode')

  await click(a, '[data-act=quick]')
  await click(a, '[data-act=ready]')
  await click(b, '[data-act=ready]')
  await click(a, '[data-act=start]')
  await pickup(a, b)
  await catchVince(a)
  await snap(b, 'curbM')
  await Promise.all([board(a, true), board(b, false)])
  await snap(a, 'cab')
  await snap(b, 'cabM')
  await task(a, 'Drive to', 24500)
  await a.keyboard.down('w')
  await a.waitForTimeout(1980)
  await a.keyboard.up('w')
  await snap(a, 'driving')
  await a.keyboard.down('Space')
  await b.setViewportSize({ width: 844, height: 390 })
  await b.waitForTimeout(540)
  await snap(b, 'landM')
  await a.keyboard.up('Space')
  await b.reload({ waitUntil: 'domcontentloaded' })
  await b.waitForSelector('#fp')
  await b.waitForTimeout(1350)
  await snap(b, 'rejoinM')
  assert.match(await b.innerText('#task'), /Riding with/)
  await Promise.all([a.context().close(), b.context().close()])
  const phoneDriver = await browser.newPage(phone)
  check(phoneDriver)
  await phoneDriver.goto(base)
  await phoneDriver.waitForFunction(() => document.body.dataset.models === '6')
  await click(phoneDriver, '[data-go=solo]')
  await phoneDriver.fill('#nick', 'Joy')
  await click(phoneDriver, '[data-act=enter]')
  await click(phoneDriver, '[data-act=quick]')
  await click(phoneDriver, '[data-act=ready]')
  await click(phoneDriver, '[data-act=start]')
  await pickup(phoneDriver)
  await catchVince(phoneDriver)
  await hold(phoneDriver, '.padlook', -22, 6, 120)
  await hold(phoneDriver, '.padlook', 22, -6, 120)
  await board(phoneDriver, true)
  await task(phoneDriver, 'Drive to', 24500)
  await hold(phoneDriver, '[data-role=KeyW]', 0, 0, 1020)
  await snap(phoneDriver, 'driveM')
  assert.ok(parseInt(await phoneDriver.innerText('#gauge')) > 0)
  await hold(phoneDriver, '[data-role=Space]', 0, 0, 950)
  await phoneDriver.waitForTimeout(300)
  assert.match(await phoneDriver.innerText('#gauge'), /^0 km/)
  // Steering alone must never accelerate the car. Slide between pedals under load.
  await hold(phoneDriver, '#joystick', 7, -55, 620)
  await phoneDriver.waitForTimeout(180)
  assert.match(await phoneDriver.innerText('#gauge'), /^0 km/)
  const pad = await phoneDriver.context().newCDPSession(phoneDriver)
  const centre = async (id, sel) => {
    const box = await phoneDriver.locator(sel).boundingBox()
    return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  const wheel = await centre(1, '#joystick'),
    gas = await centre(2, '#pedals [data-role=KeyW]'),
    brake = await centre(2, '#pedals [data-role=Space]')
  const slide = (type, ...touchPoints) => pad.send('Input.dispatchTouchEvent', { type, touchPoints })
  await slide('touchStart', wheel, gas)
  await slide('touchMove', { ...wheel, x: wheel.x + 26, y: wheel.y + 25 }, gas)
  await phoneDriver.waitForTimeout(870)
  assert.ok(parseInt(await phoneDriver.innerText('#gauge')) > 0)
  await snap(phoneDriver, 'touch-gas')
  await slide('touchMove', wheel, brake)
  await phoneDriver.waitForSelector('#pedals [data-role=Space].pressed')
  await phoneDriver.waitForTimeout(1100)
  await snap(phoneDriver, 'touch-brake')
  assert.match(await phoneDriver.innerText('#gauge'), /^0 km/)
  await slide('touchCancel')
  await phoneDriver.waitForTimeout(120)
  assert.equal(await phoneDriver.locator('#pedals .pressed').count(), 0)
  await pad.detach()
  await phoneDriver.setViewportSize({ width: 844, height: 390 })
  await phoneDriver.waitForTimeout(340)
  await snap(phoneDriver, 'touch-land-drive')
  console.log('Independent steering, two thumbs, slide to brake and cancel passed')
  console.log('Mobile solo touch move, look, open, sit, hold accelerator and brake passed')
  assert.deepEqual(errors, [])
  console.log('Passed Chrome desktop, emulated phone, shared doors, driving, rotate and refresh.')
} catch (error) {
  for (const context of browser.contexts())
    for (const page of context.pages()) {
      console.log(
        'Last screen',
        await page
          .locator('#ui')
          .innerText()
          .catch(() => '?'),
      )
    }
  throw error
} finally {
  await browser.close()
}
