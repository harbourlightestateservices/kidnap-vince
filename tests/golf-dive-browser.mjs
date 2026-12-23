// BASE points to a local Vite dev server. Freeze the practice clock between
// frames so a slow software renderer gets the same shots as a fast desktop.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

async function play(browser, size) {
  const room = await solo(browser, size, { seed: 1728, length: 6, name: 'golf-dive' })
  const { p, snap, touch } = room
  try {
    await p.evaluate(async () => {
      const { beginFestival } = await import('/server/festival/index.ts')
      const room = window.practiceRoom,
        game = room.game,
        street = game.street,
        w = street.w
      clearInterval(room.timer)
      delete w.hunt
      delete w.chase
      w.join = true
      game.s.sus = 0
      window.eventStep = async (ms) => {
        while (ms > 0) {
          const step = Math.min(ms, 40)
          game.advance(game.now + step)
          ms -= step
        }
        room.last = performance.now()
        room.dirty = true
        room.tick()
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }
      window.arrive = async (stop) => {
        w.stop = w.trip = stop
        w.people.forEach((q) =>
          Object.assign(q, { seat: -1, kart: -1, carry: -1, held: -1, inside: true, stamp: 0 }),
        )
        if (!beginFestival(street)) throw Error('Venue ' + stop)
        await window.eventStep(5280)
      }
      await window.arrive(13)
    })
    const canvas = p.locator('#festival canvas')
    await canvas.waitFor()
    await p.waitForSelector('#festival aside', { state: 'hidden' })
    const frame = await canvas.boundingBox()
    const tap = ({ x, y }) =>
      touch ? p.touchscreen.tap(x + frame.x, y + frame.y) : p.mouse.click(x + frame.x, y + frame.y)
    const step = (ms) => p.evaluate((t) => window.eventStep(t), ms)
    const event = () => p.evaluate(() => window.practiceRoom.game.street.w.festival)
    const golf = await p.evaluate(async () => {
      const { golfLayout, golfMap } = await import('/src/festival/golf.ts')
      const { courses } = await import('/shared/festival/golf.ts')
      const { width: w, height: h } = document.querySelector('#festival canvas').getBoundingClientRect()
      const sheet = golfLayout({ w, h })
      const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })
      const [x, y] = golfMap(sheet, true, courses[0]).point(...courses[0].cup)
      return { map: center(sheet.view), pin: { x, y }, fire: center(sheet.fire), gauge: sheet.gauge }
    })
    const power = (u) => tap({ x: golf.gauge.x + 12 + (golf.gauge.w - 24) * u, y: golf.gauge.y + 16 })
    const strike = () => (touch ? tap(golf.fire) : p.keyboard.press('Space'))
    await snap('tee')
    if (touch) {
      await tap(golf.map)
      await step(40)
      await tap(golf.pin)
    } else await p.keyboard.press('q')
    await power(0.51)
    await step(60)
    await snap('line')
    await strike()
    await step(1750)
    assert.deepEqual((await event()).data.balls[0].card, [1])
    await snap('ace')
    // Stage a lie aimed at the ferry launch. The actual roll, landing,
    // score and stroke count must still come through the room.
    await p.evaluate(async () => {
      const f = window.practiceRoom.game.street.w.festival
      Object.assign(f.data, { hole: 4, high: false, start: f.elapsed, next: 0, phase: 0 })
      for (const b of f.data.balls)
        Object.assign(b, {
          x: -2.5,
          y: 1.13,
          shots: 0,
          card: [1, 2, 3, 3],
          vx: 0,
          vy: 0,
          ready: 0,
          hit: undefined,
          hitAt: undefined,
        })
      await window.eventStep(100)
    })
    await power(0.69)
    await step(50)
    await snap('launch-line')
    await strike()
    await step(620)
    const hop = (await event()).data.balls[0]
    assert.equal(hop.shots, 1)
    assert.ok(hop.loft > 0.38 && hop.y > 7.1)
    await snap('airborne')
    await step(2400)
    const landed = (await event()).data.balls[0]
    assert.ok(landed.y > 9.8 && !landed.loft)
    await snap('landed')
    await p.evaluate(async () => {
      const f = window.practiceRoom.game.street.w.festival
      Object.assign(f.data, { hole: 5, high: false, start: f.elapsed, next: 0, phase: 0 })
      for (const b of f.data.balls)
        Object.assign(b, {
          x: 0,
          y: 1.13,
          shots: 0,
          card: [1, 2, 3, 3, 2],
          vx: 0,
          vy: 0,
          ready: 0,
          hit: undefined,
          hitAt: undefined,
        })
      await window.eventStep(100)
    })
    await power(0.72)
    await step(50)
    await snap('spring-line')
    await strike()
    await step(467)
    const skip = (await event()).data.balls[0]
    assert.ok(skip.loft > 0.75 && skip.y > 6 && skip.vy > 0)
    await snap('spring')
    await step(220)
    assert.ok((await event()).data.balls[0].y > 7.5)

    await p.evaluate(() => window.arrive(14))
    const flight = await p.evaluate(async () => {
      const { frameSize } = await import('/src/festival/dive-flight.ts')
      const { brakeAt, jumpAt } = await import('/src/festival/dive-ui.ts')
      const { width: w, height: h } = document.querySelector('#festival canvas').getBoundingClientRect()
      const l = frameSize(w, h)
      return { ...l, brake: brakeAt(l), jump: jumpAt({ w, h }) }
    })
    const action = () => (touch ? tap(flight.jump) : p.keyboard.press('Space'))
    await snap('cabin')
    await action()
    await step(730)
    assert.ok((await event()).data.crew[0].jump >= 0)
    await snap('jump')
    await step(4940)
    await snap('approach')
    // Place the next obstacle at the start of the first crosswind.
    const eye = await p.evaluate(async () => {
      const f = window.practiceRoom.game.street.w.festival
      const { waveAt } = await import('/shared/festival/dive-course.ts')
      f.data.wave = 4
      const wave = waveAt(f.data.seed, 4)
      await window.eventStep(wave.open + 520 - f.elapsed)
      return wave.zones[0]
    })
    await snap('wind')
    await tap({ x: flight.cx + eye.x * flight.px, y: flight.cy + eye.z * flight.px })
    await step(390)
    assert.ok((await event()).data.crew[0].aim)
    await snap('route')
    const cdp = touch ? await p.context().newCDPSession(p) : undefined
    if (touch)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ id: 1, x: flight.brake.x + frame.x, y: flight.brake.y + frame.y }],
      })
    else await p.keyboard.down('e')
    await p.waitForFunction(() => window.practiceRoom.game.street.pads[0].hold)
    await step(135)
    assert.equal((await event()).data.crew[0].braking, true)
    await snap('brake')
    if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else await p.keyboard.up('e')
    await p.waitForFunction(() => !window.practiceRoom.game.street.pads[0].hold)
    if (touch) await tap({ x: flight.rollX, y: flight.rollY })
    else await p.keyboard.press('Space')
    await step(247)
    assert.ok((await event()).data.crew[0].roll > 0)
    await snap('roll')
    await step(992)
    await snap('past-cloud')
    // The last two are inside the cloud opening. Start in last place and
    // roll past a rival who just spent their boost. Let the real gate decide.
    const final = await p.evaluate(async () => {
      const f = window.practiceRoom.game.street.w.festival
      const { waveAt, finals } = await import('/shared/festival/dive-course.ts')
      const d = f.data
      d.wave = finals
      d.outs = 4
      const w = waveAt(d.seed, finals)
      const [center] = w.zones
      f.elapsed = w.at - 320
      d.crew.forEach((p, i) =>
        Object.assign(p, {
          x: center.x + (i ? -1.92 : 2.1),
          z: center.z,
          vx: i ? -1.95 : 0,
          vz: 0,
          out: i > 1 ? i - 1 : 0,
          passed: finals,
          roll: i ? w.at - 1200 : -10000,
          aim: undefined,
        }),
      )
      await window.eventStep(40)
      return center
    })
    await snap('final-eye')
    await tap({ x: flight.cx + final.x * flight.px, y: flight.cy + final.z * flight.px })
    if (touch) await tap({ x: flight.rollX, y: flight.rollY })
    else await p.keyboard.press('Space')
    await step(138)
    assert.ok((await event()).data.crew[0].aim)
    await snap('race')
    await step(1310)
    const win = await event()
    assert.equal(win.data.winner, 0)
    assert.equal(win.data.crew[1].out, 5)
    assert.equal(win.data.outs, 5)
    await snap('canopy')
    await step(win.data.won + 3180 - win.elapsed)
    await snap('final')
    await action()
    await step(225)
    assert.ok(Math.abs((await event()).data.flare - 3260) < 235)
    await step(810)
    await snap('touchdown')
    console.log(size, 'ace, canal and uphill jumps, gust, radar, brake, roll, last knockout, chute and flare')
  } catch (e) {
    await snap('failed')
    throw e
  } finally {
    await room.finish()
  }
}

const browser = await launch()
try {
  for (const size of (process.argv[2] || '1360x820,390x844').split(',')) await play(browser, size)
} finally {
  await browser.close()
}
