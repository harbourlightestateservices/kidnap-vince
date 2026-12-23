// Start the real local festival, pausing the interval between samples.
// Input goes through the live canvas, keyboard and touch handlers.
import assert from 'node:assert/strict'
import { solo, launch } from './solo-lab.mjs'

async function contest(room, stop) {
  const { p, touch } = room
  await p.evaluate(async (stop) => {
    const { beginFestival } = await import('/server/festival/index.ts')
    const { place } = await import('/shared/city.ts')
    const room = window.practiceRoom,
      game = room.game,
      street = game.street,
      w = street.w
    clearInterval(room.timer)
    delete w.hunt
    delete w.chase
    w.trip = w.stop = stop
    w.sign = place(stop).name
    w.join = true
    w.people.forEach((q) => {
      q.seat = q.kart = q.carry = q.held = -1
      q.inside = true
      q.stamp = 0
    })
    game.s.sus = 0
    if (!beginFestival(street)) throw Error('Failed to start ' + stop)
    window.advanceContest = async (ms) => {
      while (ms > 0) {
        const dt = Math.min(40, ms)
        game.advance(game.now + dt)
        ms -= dt
      }
      room.last = performance.now()
      room.dirty = true
      room.tick()
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }
    await window.advanceContest(5720)
  }, stop)
  const canvas = p.locator('#festival canvas')
  await canvas.waitFor()
  await p.waitForSelector('#festival aside', { state: 'hidden' })
  const frame = await canvas.boundingBox()
  const point = ({ x, y }) => [x + frame.x, y + frame.y]
  const tap = (q) => (touch ? p.touchscreen.tap(...point(q)) : p.mouse.click(...point(q)))
  const step = (ms) => p.evaluate((ms) => window.advanceContest(ms), ms)
  const event = () => p.evaluate(() => window.practiceRoom.game.street.w.festival)
  const axis = (key, target) =>
    p.waitForFunction(
      ([key, target]) => window.practiceRoom.game.street.pads[0][key] === target,
      [key, target],
    )
  return { ...room, frame, tap, step, event, axis }
}
async function pottery({ p, touch, tap, step, event, snap }) {
  const recipe = () =>
    p.evaluate(async () => {
      const { pieceAt, stampAt } = await import('/shared/festival/pottery.ts')
      const { layout } = await import('/src/festival/pottery-ui.ts')
      const { bands, radius } = await import('/src/festival/pottery-models.ts')
      const { horizon } = await import('/src/festival/pottery-art.ts')
      const { width, height } = document.querySelector('#festival canvas').getBoundingClientRect()
      const l = layout(width, height)
      const ev = window.practiceRoom.game.street.w.festival
      const pot = ev.data.crew[0]
      const q = pieceAt(ev.data.seed, pot.made)
      const targets = q.shape.map((v, i) => ({
        x: l.cx + radius(v) * l.scale,
        y: l.base - bands[i] * q.height * horizon * l.scale,
      }))
      const seal = { x: l.bar.x + l.bar.w * 0.87, y: l.bar.y + l.bar.h * 0.5 }
      let wait = 0
      if (pot.band === 3) while (wait < 1650 && Math.abs(stampAt(pot, ev.elapsed + wait)) > 0.026) wait += 10
      return { targets, seal, wait, pot }
    })
  const { targets, seal } = await recipe()
  await snap('clay')
  for (let i = 0; i < 3; i++) {
    await tap(targets[i])
    await step(153)
    assert.notEqual((await recipe()).pot.aim, -1)
    if (i === 1) await snap('pull')
    await step(710)
    assert.equal((await recipe()).pot.band, i + 1)
  }
  assert.equal((await recipe()).pot.exact, 7)
  await step((await recipe()).wait)
  await snap('stamp')
  if (touch) await tap(seal)
  else await p.keyboard.press('Space')
  await step(345)
  const pot = (await event()).data.crew[0]
  assert.equal(pot.made, 1)
  assert.equal(pot.stars, 1)
  await snap('glaze')
  await step(1300)
  assert.equal((await recipe()).pot.exact, 0)
}
async function poker({ p, touch, tap, step, event, snap, frame }) {
  const layout = await p.evaluate(async () => {
    const { tableLayout } = await import('/src/festival/poker-table.ts')
    const { width, height } = document.querySelector('#festival canvas').getBoundingClientRect()
    return tableLayout(width, height)
  })
  const button = (count, n) => {
    const { actionW, mid, bh, h, short, portrait } = layout
    const gap = portrait ? 6 : 9
    const width = (actionW - (count - 1) * gap) / count
    return { x: mid - actionW / 2 + n * (width + gap) + width / 2, y: h - bh / 2 - (short ? 7 : 11) }
  }
  const action = async (code, n, count = 4) => {
    if (touch) await tap(button(count, n))
    else await p.keyboard.press(code)
    await step(84)
  }
  const data = async () => (await event()).data
  for (let n = 0; n < 24 && (await data()).turn !== 0; n++) await step(792)
  const start = await data()
  assert.equal(start.turn, 0)
  await snap('cards')
  const stack = start.seats[0].stack
  if (!touch) {
    await p.keyboard.press('i')
    await p.locator('#contents').waitFor()
    await p.keyboard.press('i')
  }
  await action('a', 3)
  assert.equal(await p.isVisible('#contents'), false, 'All in opened the Pack')
  await snap('all-in')
  assert.equal((await data()).seats[0].stack, stack)
  await action('Escape', 0)
  await action('r', 2)
  await action('1', 1, 5)
  await snap('half-pot')
  assert.equal((await data()).seats[0].stack, stack)
  await action('Enter', 3, 5)
  assert.ok((await data()).seats[0].stack < stack)
  for (let n = 0; n < 18; n++) {
    const d = await data()
    if (d.board.length >= 3 || d.phase === 'show') break
    if (d.turn === 0) await action('e', 1)
    else await step(720)
  }
  const cdp = touch ? await p.context().newCDPSession(p) : null
  if (cdp)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: layout.own.x + frame.x, y: layout.own.y + frame.y, id: 1 }],
    })
  else await p.keyboard.down('h')
  await step(251)
  await snap('best-five')
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else await p.keyboard.up('h')
  await step(100)
  // Take a searched pill during a live hand. The poker layer must leave both
  // the Pack and direct use reachable.
  await p.evaluate(() => {
    const w = window.practiceRoom.game.street.w
    Object.assign(w.people[0], { held: 35, buzz: { units: 6, spores: 0 } })
    w.loot.push({ id: 35, who: 0, x: 0, z: 0 })
  })
  await step(120)
  if (touch) {
    await p.tap('#pack')
    await p.tap('#inHand [data-role=item]')
  } else await p.keyboard.press('g')
  await step(120)
  assert.ok(
    await p.evaluate(() => {
      const q = window.practiceRoom.game.street.w.people[0]
      return q.held < 0 && !q.buzz
    }),
    'The poker overlay swallowed the sober pill',
  )
}
async function brawl({ p, touch, tap, step, event, snap, frame, axis }) {
  await snap('dock')
  // A repeatable close-range drill. Stage the rival's wind-up, then send
  // every player move through the live controls at real gameplay timings.
  const buttons = await p.evaluate(async () => {
    const { controls } = await import('/src/festival/brawl.ts')
    const { context } = await import('/server/festival/index.ts')
    const { default: game } = await import('/shared/festival/brawl.ts')
    const { width, height } = document.querySelector('#festival canvas').getBoundingClientRect()
    const street = window.practiceRoom.game.street,
      ev = street.w.festival
    ev.data.fighters.forEach((q, i) => {
      Object.assign(q, {
        x: [45, -32, -210, 211, -295, 294][i],
        y: 0,
        face: i === 0 ? -1 : 1,
        deck: 0,
        vx: 0,
        vy: 0,
        move: 'idle',
        inv: 0,
        stun: 0,
        dashAt: 0,
        damage: 0,
        hitAt: -5000,
        last: -1,
        out: 0,
      })
      Object.assign(ev.data.stage.drivers[i], { steer: 0, next: 30000, drop: false, buffered: undefined })
    })
    const m = context(street, ev)
    m.people[1].bot = false
    game.act(ev.data, m, 1, 'smash')
    return Object.fromEntries(controls(width, height).map((b) => [b.id, b]))
  })
  const action = (id, code) => (touch ? tap(buttons[id]) : p.keyboard.press(code))
  const fighter = async (i = 0) => (await event()).data.fighters[i]
  await step(190)
  assert.equal((await fighter(1)).move, 'smash')
  await action('dash', 'f')
  await step(105)
  assert.ok((await fighter()).counterUntil)
  await snap('dodge')
  const cdp = touch ? await p.context().newCDPSession(p) : null
  const stick = { x: frame.x + buttons.stick.x + buttons.stick.r, y: frame.y + buttons.stick.y, id: 1 }
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] })
  else await p.keyboard.down('d')
  await axis('steer', 1)
  await step(202)
  if (cdp) {
    const jab = { x: frame.x + buttons.jab.x, y: frame.y + buttons.jab.y, id: 2 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick, jab] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await p.keyboard.press('j')
    await p.keyboard.up('d')
  }
  await step(115)
  assert.equal((await fighter(1)).damage, 14)
  await snap('counter')
  await step(230)
  await action('smash', 'k')
  await step(320)
  assert.equal((await fighter(1)).damage, 39)
  await snap('combo')
  await step(515)
  await action('jump', 'Space')
  await step(290)
  assert.ok((await fighter()).y > 75)
  await action('jump', 'Space')
  await step(284)
  assert.equal((await fighter()).air, false)
  await snap('airborne')
}
async function dive({ p, touch, tap, step, event, snap, frame, axis }) {
  const ui = await p.evaluate(async () => {
    const { frameSize } = await import('/src/festival/dive-flight.ts')
    const { brakeAt, stickAt, jumpAt } = await import('/src/festival/dive-ui.ts')
    const { width: w, height: h } = document.querySelector('#festival canvas').getBoundingClientRect()
    const l = frameSize(w, h)
    return {
      jump: jumpAt({ w, h }),
      brake: brakeAt(l),
      stick: stickAt(l, { w, h }),
      roll: { x: l.rollX, y: l.rollY },
      radar: { x: l.cx, y: l.cy },
    }
  })
  const player = async () => (await event()).data.crew[0]
  const action = (pos) => (touch ? tap(pos) : p.keyboard.press('Space'))
  await snap('exit')
  await action(ui.jump)
  await step(212)
  assert.ok((await player()).jump >= 0)
  await step(1912)
  await snap('jump')
  await step(1770)
  await tap(ui.radar)
  await step(190)
  assert.ok((await player()).aim)
  await snap('track')
  const cdp = touch ? await p.context().newCDPSession(p) : undefined
  const drag = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = (q, id) => ({ x: q.x + frame.x, y: q.y + frame.y, id })
  const stick = finger({ x: ui.stick.x + ui.stick.r * 0.82, y: ui.stick.y }, 11)
  if (cdp) {
    await drag('touchStart', [stick])
    await drag('touchStart', [stick, finger(ui.brake, 12)])
  } else {
    await p.keyboard.down('d')
    await p.keyboard.down('e')
  }
  await axis('hold', true)
  await step(214)
  assert.equal((await player()).braking, true)
  assert.equal((await player()).aim, undefined)
  await snap('brake')
  if (cdp) await drag('touchEnd', [])
  else {
    await p.keyboard.up('e')
    await p.keyboard.up('d')
  }
  await axis('hold', false)
  await action(ui.roll)
  await step(216)
  assert.ok((await player()).roll > 0)
  await snap('roll')
  await step(850)
  // Bring the field down to its final survivor to reach the in-game descent.
  await p.evaluate(() => {
    const d = window.practiceRoom.game.street.w.festival.data
    for (let i = 1; i < d.crew.length; i++) d.crew[i].out = ++d.outs
  })
  await step(100)
  assert.equal((await event()).data.winner, 0)
  await step(1100)
  await snap('canopy')
  const ev = await event()
  await step(ev.data.won + 3150 - ev.elapsed)
  await snap('flare')
  await action(ui.jump)
  await step(170)
  assert.ok(Math.abs((await event()).data.flare - 3260) <= 235)
  await step(860)
  await snap('touchdown')
}
async function bumper({ p, touch, tap, step, event, snap, frame }) {
  // Put an opponent on a visible, straight-line approach. The real simulated
  // driver still has to build speed, make contact and rebound off the brace.
  const ui = await p.evaluate(
    async ([w, h]) => {
      const { controls } = await import('/src/festival/bumper-scene.ts')
      const f = window.practiceRoom.game.street.w.festival,
        d = f.data
      Object.assign(d.cars[0], { x: 0, z: 2.25, yaw: 0, vx: 0, vz: 0, ready: 0 })
      Object.assign(d.cars[1], { x: 0, z: -2.25, yaw: Math.PI, vx: 0, vz: 7, ready: f.elapsed + 1200 })
      Object.assign(d.engine.brain[1], { to: 0, rethink: f.elapsed + 1400, x: 0, z: 1 })
      for (let i = 2; i < d.cars.length; i++) {
        Object.assign(d.cars[i], { x: i % 2 ? -6.8 : 6.8, z: i >= 4 ? 4.2 : -4.2, vx: 0, vz: 0 })
        Object.assign(d.engine.brain[i], { to: -1, rethink: f.elapsed + 1400, x: 0, z: 0 })
      }
      return controls({ w, h })
    },
    [frame.width, frame.height],
  )
  const action = (button, key) => (touch ? tap(button) : p.keyboard.press(key))
  await step(86)
  await snap('closing')
  await step(127)
  await action(ui.brace, 'f')
  await step(42)
  const braced = await event()
  assert.ok(braced.data.cars[0].brace > braced.elapsed)
  await snap('brace')
  await step(122)
  const after = await event()
  assert.ok(after.data.events.some((e) => e.kind === 'block' && e.from === 0 && e.to === 1 && e.perfect))
  assert.equal(after.data.cars[0].hp, 3)
  await snap('block')
  await action(ui.trigger, 'Space')
  await step(60)
  const reply = await event()
  assert.ok(reply.data.cars[0].turbo > reply.elapsed)
  await snap('boost')
}
const games = { 10: poker, 11: pottery, 12: brawl, 14: dive, 15: bumper }
const browser = await launch()
try {
  for (const size of (process.argv[2] || '1360x810,390x844,568x320').split(',')) {
    const room = await solo(browser, size, { length: 6, seed: 7281, name: 'contest' })
    try {
      for (const stop of (process.argv[3] || Object.keys(games).join(',')).split(',').map(Number)) {
        const f = await contest(room, stop)
        await games[stop](f)
        assert.deepEqual(room.errors, [])
        console.log(size, stop, 'passed')
      }
    } catch (error) {
      console.log(room.errors)
      await room.snap('failed')
      throw error
    } finally {
      await room.finish()
    }
  }
} finally {
  await browser.close()
}
