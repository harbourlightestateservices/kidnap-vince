// Against a Vite --dev server with BASE=http://127.0.0.1:4721/ . The
// room fixture stages the van at Harbour Circuit. All driving is via the
// real browser controls, including a sustained two-thumb drag on phones.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['390x844', '1360x820']) {
    const { p, tap, click, snap, touch, finish, errors } = await solo(browser, size, {
      length: 6,
      seed: 872,
      name: 'kart-check',
    })
    const client = touch && (await p.context().newCDPSession(p))
    const fingers = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    const pos = async (sel, id) => {
      const b = await p.locator(sel).boundingBox()
      assert(b, 'Missing ' + sel)
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id }
    }
    const snapshot = () =>
      p.evaluate(() => {
        const g = window.practiceRoom.game,
          w = g.street.w,
          q = w.people[0]
        return {
          step: w.step,
          elapsed: g.now - w.trackStart,
          x: q.x,
          z: q.z,
          angle: q.angle,
          speed: q.speed,
          gate: q.gate,
          kart: q.kart,
          finish: q.finish,
          circuit: q.circuit,
          status: document.querySelector('#kartCue')?.textContent,
          task: document.querySelector('#task')?.textContent,
          action: document.querySelector('#action')?.textContent,
        }
      })
    try {
      await p.evaluate(async () => {
        const { place } = await import('/shared/city.ts')
        window.pathTools = await import('/shared/sim.ts')
        window.kartTools = await import('/shared/karts.ts')
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        delete w.hunt
        w.chase = undefined
        w.join = true
        w.city.pin = w.trip = w.stop = 0
        const q = place(0)
        w.sign = q.name
        Object.assign(w.van, { x: q.x - 2, z: q.road + 2.48, yaw: Math.PI / 2, speed: 0 })
        w.checkpoint = { ...w.van }
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, yaw: 0, pitch: -0.1 }))
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        g.s.sus = 0
        t.enterVenue(w.people[0])
      })
      await p.waitForFunction(() => window.practiceRoom.game.street.w.step === 'grid')
      await p.waitForTimeout(470)
      await snap('entrance')
      for (let attempt = 0; attempt < 4 && (await snapshot()).kart < 0; attempt++) {
        let timer
        if (!(await snapshot()).action?.includes('Sit in kart')) {
          if (touch) {
            const stick = await pos('#joystick', 1),
              face = await pos('[data-role=centre]', 2)
            await fingers('touchStart', stick, face)
            await fingers('touchMove', { ...stick, y: stick.y - 35 }, face)
          } else {
            await p.keyboard.press('q')
            await p.keyboard.down('w')
            timer = setInterval(() => p.keyboard.press('q').catch(() => {}), 129)
          }
          try {
            await p
              .waitForFunction(
                () => document.querySelector('#action')?.textContent.includes('Sit in kart'),
                null,
                { timeout: 4200, polling: 40 },
              )
              .catch(() => {})
          } finally {
            if (touch) await fingers('touchEnd')
            else {
              clearInterval(timer)
              await p.keyboard.up('w')
            }
          }
        }
        if ((await snapshot()).action?.includes('Sit in kart')) {
          if (touch) await tap('#use')
          else await p.keyboard.press('e')
          await p.waitForTimeout(475)
        }
      }
      assert.ok((await snapshot()).kart >= 0, 'Could not walk to the grid')
      await p.waitForSelector('#fp.kartGrid.driving')
      const gas = touch && (await pos('#pedals [data-role=KeyW]', 2))
      const stick = touch && (await pos('#joystick', 1))
      if (touch) await fingers('touchStart', gas)
      else await p.keyboard.down('w')
      await snap('lights')
      await p.waitForSelector('#fp.kartRun')
      await p.waitForTimeout(660)
      assert.ok((await snapshot()).speed > 3, 'Lost throttle when the lights changed')
      if (touch) assert.ok(await p.locator('#pedals [data-role=KeyW].pressed').count(), 'Lost pedal hold')
      await snap('go')
      assert.ok(
        await p.evaluate(() => {
          const a = document.querySelector('#lap').getBoundingClientRect(),
            b = document.querySelector('#notice').getBoundingClientRect()
          return (
            b.width === 0 || a.bottom <= b.top || b.bottom <= a.top || b.right <= a.left || a.right <= b.left
          )
        }),
        'A notice covers the lap display',
      )
      if (touch) await fingers('touchEnd')
      else await p.keyboard.up('w')
      await click('settings')
      await p.waitForSelector('.settings')
      const frozen = await snapshot()
      await p.waitForTimeout(440)
      assert.deepEqual(await snapshot(), frozen, 'Settings did not freeze solo racing')
      await click('close')
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          t = g.street
        t.w.people.forEach((q) => (q.hiddenUntil = g.now + 50000))
        t.raid.begin()
        g.s.fastMode = true
      })
      await p.waitForFunction(() => window.practiceRoom.game.street.w.raid !== undefined)
      await snap('swat')
      await p.waitForFunction(
        () => {
          const g = window.practiceRoom.game
          if (g.street.w.step !== 'race') return false
          g.s.fastMode = false
          return true
        },
        null,
        { timeout: 17000 },
      )
      await p.waitForSelector('#fp.kartRun')
      const back = await snapshot()
      assert.equal(back.kart, frozen.kart)
      assert.ok(back.elapsed < frozen.elapsed + 2200, 'Raid time counted as lap time')
      if (touch) await tap('[data-role=camera]')
      else await p.keyboard.press('c')
      await p.waitForTimeout(340)
      await snap('mirror')
      if (touch) await tap('[data-role=reset]')
      else await p.keyboard.press('r')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].circuit.reset !== undefined)
      await snap('reset')
      if (process.env.SMOKE === '1') continue
      const step = () =>
        p.evaluate(() => {
          const { roadPoint, track, angle, loop } = window.pathTools
          const { bendAt, wrongWay } = window.kartTools
          const g = window.practiceRoom.game,
            w = g.street.w,
            d = w.people[0]
          const a = roadPoint(d),
            target = track(a.t + 5.75, 10.35)
          const diff = angle(Math.atan2(target.x - d.x, d.z - target.z) - d.angle)
          const look = bendAt((a.t + Math.min(1.7, d.speed * 0.075)) % loop)
          return {
            steer: look.inTurn && Math.abs(diff) < 0.72 ? 1 : Math.abs(diff) > 0.17 ? Math.sign(diff) : 0,
            gate: d.gate,
            finish: d.finish,
            speed: d.speed,
            bad: wrongWay(d),
            now: g.now,
            boost: d.circuit.turbo,
            charge: d.circuit.charge,
            step: w.step,
          }
        })
      if (touch) await fingers('touchStart', stick, gas)
      else await p.keyboard.down('w')
      const deadline = Date.now() + 105000
      let last = 0,
        bad = 0,
        earned = 0,
        slide = false,
        resets = 0,
        lap = 1
      while (Date.now() < deadline) {
        const q = await step()
        if (q.step !== 'race' || q.finish) break
        if (q.bad || q.speed < 1) bad ||= q.now
        else bad = 0
        if (bad && q.now - bad > 1050) {
          if (touch) {
            await fingers('touchEnd')
            await tap('[data-role=reset]')
            await fingers('touchStart', stick, gas)
            last = 0
          } else await p.keyboard.press('r')
          resets++
          bad = 0
        }
        if (last !== q.steer) {
          if (touch) await fingers('touchMove', { ...stick, x: stick.x + q.steer * 53 }, gas)
          else {
            if (last) await p.keyboard.up(last < 0 ? 'a' : 'd')
            if (q.steer) await p.keyboard.down(q.steer < 0 ? 'a' : 'd')
          }
          last = q.steer
        }
        if (q.charge > 0.73 && !slide) {
          slide = true
          await snap('drift')
        }
        if (q.boost && q.boost !== earned) {
          if (!earned) await snap('boost')
          earned = q.boost
        }
        if (q.gate >= 10 * lap) {
          lap++
          await snap('lap-' + lap)
        }
        await p.waitForTimeout(47)
      }
      if (touch) await fingers('touchEnd')
      else {
        await p.keyboard.up('w')
        if (last) await p.keyboard.up(last < 0 ? 'a' : 'd')
      }
      const end = await snapshot()
      assert.equal(end.gate, 30, 'Missed a gate')
      assert.ok(end.finish > 0, 'No finish time')
      assert.equal(end.circuit.split.length, 3)
      assert.ok(earned > 0, 'No boost fired')
      assert.ok(slide, 'No drift registered')
      await snap('finish')
      await p.waitForSelector('#scores:not(:empty)', { timeout: 65000 })
      await p.waitForTimeout(782)
      await snap('times')
      console.log(size, 'finished', end.finish, 'ms, splits', end.circuit.split, 'additional resets', resets)
    } catch (e) {
      process.exitCode = 1
      console.error(size, e.stack?.slice(0, 500), errors, await snapshot().catch(() => ''))
      await snap('fail')
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
