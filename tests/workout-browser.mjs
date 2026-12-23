// Run against a local Vite game, e.g. BASE=http://127.0.0.1:4728/ node tests/workout-browser.mjs
// Stage just the arrival. The festival view, timers, actions and awards are the live solo room.
// GYM_CHOICES=1 exercises the four specialist routes, phone and pause interruptions.
// GYM_GROUP=1 stages five friends on different machines alongside the local player.
// GYM_PRO=1 earns the Pro circuit, then re-enters on the same profile.
import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'

async function enter(p, group = false) {
  await p.evaluate(async (group) => {
    const t = window.practiceRoom.game.street,
      w = t.w
    const { gym, place } = await import('/shared/city.ts')
    const { stateFor } = await import('/server/festival/index.ts')
    const rules = await import('/shared/festival/workout-rules.ts')
    delete w.hunt
    delete w.chase
    w.join = true
    w.people.forEach((a, i) => Object.assign(a, { seat: i, stamp: 0, inside: false }))
    const venue = place(gym)
    Object.assign(w.van, { x: venue.x - 2, z: venue.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.convoy.start()
    t.step('road')
    t.syncSeats()
    t.s.sus = 0
    for (let i = 0; i < (group ? 6 : 1); i++) {
      t.s.players[i].online = true
      t.side.open(i)
      t.side.control(i, 'visit:counter')
      t.side.control(i, i ? 'visit:join:' + w.city.guests[0].session : group ? 'visit:invite' : 'visit:solo')
    }
    if (group) t.side.control(0, 'visit:start')
    const guest = w.city.guests[0],
      event = t.side.rounds.get(guest.session),
      data = event.data
    const api = CanvasRenderingContext2D.prototype,
      original = (window.gymFillText ??= api.fillText),
      arc = (window.gymArc ??= api.arc)
    const labels = {}
    let crosshair
    // Tap the painted reticle so a disconnected or misaligned HUD fails this test.
    api.arc = function (x, y, ...etc) {
      if (this.lineWidth === 8 && this.strokeStyle === '#112138' && this.canvas.closest('#festival')) {
        crosshair = { x, y }
      }
      return arc.call(this, x, y, ...etc)
    }
    api.fillText = function (label, x, y, ...etc) {
      if (this.canvas.closest('#festival')) labels[label] = { x, y }
      return original.call(this, label, x, y, ...etc)
    }
    window.readGym = () => {
      const athlete = data.players[0],
        s = athlete.station
      const t = event.elapsed - rules.bell(data)
      return {
        kind: event.kind,
        set: data.set,
        elapsed: event.elapsed,
        t,
        s,
        score: athlete.points,
        form: athlete.form,
        plan: athlete.plan,
        result: guest.result,
        aim: s?.type === 'wall' && crosshair,
        ready: s && rules.readyAt(s),
        active: rules.activeTime,
      }
    }
    window.gymLabels = labels
    window.viewer = (i) => stateFor(t.s, t.s.players[i].id, t).world?.festival?.kind
  }, group)
}

async function groupSession({ p, snap, touch }) {
  await enter(p, true)
  await p.waitForFunction(() => window.readGym().elapsed > 560)
  const viewers = await p.evaluate(() => {
    const control = (i, plan) => window.practiceRoom.game.street.side.control(i, 'fest:pick:' + plan)
    const plans = ['box', 'bench', 'wall', 'row', 'all']
    plans.forEach((plan, j) => control(j + 1, plan))
    return Array.from({ length: 6 }, (_, i) => window.viewer(i))
  })
  assert.deepEqual(viewers, Array(6).fill('workout'))
  await p.waitForFunction(() => Object.keys(window.gymLabels).some((x) => x.startsWith('5 / 6 ready')))
  await snap('group-ready')
  const { x, y, width, height } = await p.locator('#festival canvas').boundingBox()
  const tap = (a, b) => (touch ? p.touchscreen.tap(x + a, y + b) : p.mouse.click(x + a, y + b))
  const choice = await p.evaluate(() => window.gymLabels.BOXING)
  await tap(choice.x, choice.y)
  await p.waitForFunction(() => window.readGym().t > 210 && window.readGym().set === 0)
  await snap('group-box')
  await tap(width / 6, height - 37)
  await p.waitForFunction(() => window.readGym().s.step === 1 && window.gymLabels['✓'])
  const check = await p.evaluate(() => window.gymLabels['✓'])
  await p.waitForTimeout(320)
  await tap(width / 2, check.y)
  await p.waitForTimeout(140)
  const next = await p.evaluate(() => window.readGym())
  assert.equal(next.s.move, 'D', 'Tapping the displayed Cross prompt punches with the right glove')
  assert.equal(next.score[0], 2)
  await p.waitForFunction(() => {
    const { s, t } = window.readGym()
    return t >= s.ready + 215
  })
  await snap('group-swing')
  await tap(width / 2, height - 37)
  await p.waitForFunction(() => window.readGym().s.move === 'S')
  assert.equal((await p.evaluate(() => window.readGym())).score[0], 5)
  await snap('group-duck')
}

async function checkChoices({ p, touch, snap }) {
  const plans = ['box', 'bench', 'row', 'wall']
  const names = ['BOXING', 'BENCH PRESS', 'ROWING', 'WALL BALLS']
  for (const [i, plan] of plans.entries()) {
    await enter(p)
    await p.waitForFunction((title) => !!window.gymLabels[title], names[i])
    const label = await p.evaluate((title) => window.gymLabels[title], names[i])
    const { x, y } = await p.locator('#festival canvas').boundingBox()
    if (touch) await p.touchscreen.tap(x + label.x, y + label.y)
    else await p.keyboard.press('Digit' + (i + 1))
    await p.waitForFunction(() => window.readGym().set === 0)
    const d = await p.evaluate(() => window.readGym())
    assert.equal(d.plan, plan)
    assert.equal(d.s.type, plan)
    console.log('Started', plan)
    if (plan === 'bench') {
      await p.waitForFunction(() => window.readGym().t > 120)
      await snap('bench-fit')
    }
    if (!touch && plan === 'box') {
      await p.waitForFunction(() => window.readGym().t > 120)
      await p.keyboard.press('KeyP')
      await p.waitForSelector('#cell:not([hidden])')
      await p.keyboard.press('KeyA')
      await snap('phone')
      assert.equal((await p.evaluate(() => window.readGym())).s.step, 0, 'No punch through the phone')
      await p.keyboard.press('Escape')
      await p.waitForSelector('#cell', { state: 'hidden' })
      await p.waitForTimeout(160)
      await p.keyboard.press('KeyA')
      await p.waitForFunction(() => window.readGym().s.step === 1)
    }
    if (!touch && plan === 'row') {
      await p.waitForFunction(() => window.readGym().t > 120)
      await p.keyboard.down('Space')
      await p.waitForFunction(() => window.readGym().s.held >= 0)
      await p.click('#festival [data-act=settings]')
      await p.waitForSelector('.settings')
      await p.keyboard.up('Space')
      const pause = await p.evaluate(() => window.readGym().elapsed)
      await p.waitForTimeout(370)
      assert.equal(await p.evaluate(() => window.readGym().elapsed), pause)
      await p.click('.settings [data-act=close]')
      await p.waitForFunction((t) => window.readGym().elapsed > t + 445, pause)
      const { s } = await p.evaluate(() => window.readGym())
      assert.equal(s.held, -1, 'Pause clears the interrupted pull')
      assert.equal(s.strokes, 0, 'Resuming a stroke costs no attempt')
    }
    if (!touch && plan === 'wall') {
      await p.waitForFunction(() => window.readGym().t > 120)
      await p.keyboard.press('ArrowRight')
      await p.keyboard.press('ArrowUp')
      await p.keyboard.press('Space')
      await p.waitForFunction(() => window.readGym().s.throws === 1)
      const { s } = await p.evaluate(() => window.readGym())
      assert(s.x > 0 && s.y > 0, 'Keyboard aim steers the throw')
    }
    await p.evaluate(() => window.practiceRoom.game.street.side.leave(0, true))
    await p.waitForSelector('#festival', { state: 'detached' })
  }
}

async function run({ p, touch, snap: capture }, previousBest = 0) {
  const pro = previousBest > 0
  const snap = (name) => capture((pro ? 'pro-' : '') + name)
  const remapped = pro && !touch
  const key = (move) =>
    remapped
      ? { A: 'KeyL', D: 'KeyB', S: 'KeyV', Space: 'KeyU' }[move]
      : move === 'Space'
        ? move
        : 'Key' + move
  if (pro) {
    await p.evaluate(() => window.practiceRoom.game.street.side.leave(0, true))
    await p.waitForSelector('#festival', { state: 'detached' })
    if (remapped)
      await p.evaluate(async () => {
        const src = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/bindings.ts'))
        const { keys } = await import(src.name)
        for (const [action, bound] of [
          ['KeyA', 'KeyL'],
          ['KeyD', 'KeyB'],
          ['KeyS', 'KeyV'],
          ['Space', 'KeyU'],
        ])
          keys.rebind(action, bound)
      })
  }
  await enter(p)
  const read = () => p.evaluate(() => window.readGym())
  await p.waitForSelector('#festival canvas')
  await p.waitForFunction(() => window.readGym().elapsed >= 670)
  await snap('menu')
  assert.equal(await p.evaluate(() => window.viewer(0)), 'workout')
  assert.equal(await p.evaluate(() => window.viewer(1)), undefined)
  assert.equal((await read()).set, -1)
  const box = await p.locator('#festival canvas').boundingBox()
  const { x, y, width: w, height: h } = box
  const cdp = touch ? await p.context().newCDPSession(p) : null
  const tap = (a, b) => (touch ? p.touchscreen.tap(x + a, y + b) : p.mouse.click(x + a, y + b))
  const finger = (type, a = 0.5, b = h - 36) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: x + a * w, y: y + b }],
    })
  const label = await p.evaluate((pro) => window.gymLabels[pro ? 'PRO CIRCUIT' : 'FULL CIRCUIT'], pro)
  assert(label, 'Circuit button is visible')
  if (touch) await tap(label.x, label.y)
  else await p.keyboard.press(pro ? 'Digit6' : 'Digit5')
  await p.waitForFunction(() => window.readGym().set === 0)
  assert.equal((await read()).plan, pro ? 'pro' : 'all')
  if (process.env.GYM_MENU) return
  for (const [index, exercise] of ['box', 'bench', 'row', 'wall'].entries()) {
    await p.waitForFunction((n) => window.readGym().set === n && window.readGym().t > 95, index)
    const first = await read()
    assert.equal(first.s.type, exercise)
    if (!index) assert.match(await p.locator('#festival header time').innerText(), /^0:5[3-6]$/)
    await snap(exercise)
    let held,
      actionShot = false
    for (;;) {
      const { t, s, ready, aim, active, set, result } = await read()
      if (result || set !== index || t >= active) break
      if (exercise === 'box' && t > s.ready + 182) {
        const move = s.cue[s.step]
        if (!actionShot) {
          assert.equal(move, 'A')
          await tap(w / 2 - Math.min(h * 0.122, w * 0.139), h * 0.514)
        } else if (touch) await tap(w * { A: 1 / 6, S: 0.5, D: 5 / 6 }[move], h - 36)
        else await p.keyboard.press(key(move))
        if (!actionShot) {
          actionShot = true
          await p.waitForTimeout(76)
          assert.equal((await read()).s.move, 'A', 'Direct strike on the lit pad uses the left glove')
          await snap('punch')
        }
      }
      if (exercise === 'bench') {
        const next = s.lean > 0.19 ? key('A') : s.lean < -0.19 ? key('D') : held || key('A')
        if (held !== next) {
          if (touch) await finger(held ? 'touchMove' : 'touchStart', next === key('A') ? 0.16 : 0.84)
          else {
            if (held) await p.keyboard.up(held)
            await p.keyboard.down(next)
          }
          held = next
        }
        if (!actionShot && s.height > 0.57) {
          actionShot = true
          await snap('press')
        }
      }
      if (exercise === 'row') {
        if (!held && s.held < 0 && t >= ready + 129) {
          if (touch) await finger('touchStart')
          else await p.keyboard.down(key('Space'))
          held = key('Space')
        }
        if (held && s.held >= 0 && t - s.held > s.target - 35) {
          if (touch) await finger('touchEnd')
          else await p.keyboard.up(key('Space'))
          held = undefined
          if (!actionShot) {
            actionShot = true
            await snap('return')
          }
        }
      }
      if (exercise === 'wall' && t >= ready + 202) {
        assert(aim, 'The lead marker is visible')
        await tap(aim.x, aim.y)
        if (!actionShot) {
          actionShot = true
          await p.waitForTimeout(178)
          await snap('throw')
        }
      }
      await p.waitForTimeout(37)
    }
    if (held) {
      if (touch) await finger('touchEnd')
      else await p.keyboard.up(held)
    }
    await p.waitForTimeout(475)
    const now = await read()
    console.log(exercise, now.score, JSON.stringify(now.s))
    assert(now.score[index] >= 15, 'A clear on ' + exercise)
    if (process.env.GYM_PRO) assert(now.form[index] > 0, 'A form star on ' + exercise)
  }
  await p.waitForFunction(() => window.readGym().result)
  const { result } = await read()
  await p.waitForTimeout(300)
  await snap('result')
  assert(result.rows[0].score >= 90)
  assert.equal(result.best, Math.max(previousBest, result.rows[0].score))
  assert.equal(await p.evaluate(() => Number(localStorage.getItem('kvs.workout.best'))), result.best)
  assert(result.rows[0].detail.includes('★'))
  if (pro) {
    assert.match(result.rows[0].detail, /Pro/)
    assert.match(result.benefit, /claimed/i)
  } else assert(result.benefit.includes('$'))
  console.log('Reward', result)
  if (cdp) await cdp.detach()
  return result.best
}

const browser = await launch()
try {
  for (const size of (process.argv[2] || '1366x768,390x844').split(',')) {
    const room = await solo(browser, size, {
      name: process.env.GYM_PRO ? 'workout-pro' : 'workout',
      seed: 114,
    })
    try {
      if (process.env.GYM_GROUP) await groupSession(room)
      else if (process.env.GYM_CHOICES) await checkChoices(room)
      else {
        const best = await run(room)
        if (process.env.GYM_PRO && !process.env.GYM_MENU) await run(room, best)
      }
      console.log(size, 'passed')
    } catch (err) {
      console.error(await room.p.evaluate(() => window.readGym?.()), room.errors)
      await room.snap('error')
      throw err
    } finally {
      await room.finish()
    }
  }
} finally {
  await browser.close()
}
