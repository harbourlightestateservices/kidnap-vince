// BASE points at a Vite dev server. Stage the approach to each feature,
// then drive the actual player controls through takeoff, impact and recovery.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

async function tryLines(browser, size, stops) {
  const { p, touch, snap, finish } = await solo(browser, size, { name: 'alpine-lines', seed: 112, length: 6 })
  try {
    await p.evaluate(async () => {
      const { place } = await import('/shared/city.ts')
      const { marker, runAt, fork, sledFeature } = await import('/shared/festival/alpine-course.ts')
      const { cue } = await import('/shared/festival/alpine.ts')
      const { layout } = await import('/src/festival/alpine-hud.ts')
      const room = window.practiceRoom,
        g = room.game,
        t = g.street,
        w = t.w
      clearInterval(room.timer)
      t.practice = true
      window.arrive = async (k) => {
        t.side.leave(0, true)
        delete w.hunt
        delete w.chase
        w.join = true
        g.s.sus = 0
        w.people.forEach((a, i) => Object.assign(a, { seat: i, stamp: 0, inside: false }))
        const q = place(k)
        Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        t.side.open(0)
        t.side.control(0, 'visit:counter')
        t.side.control(0, 'visit:solo')
        const f = t.side.rounds.get(w.city.guests[0].session)
        if (f.kind !== 'alpine') throw Error(f.kind)
        const p = f.data.crew[0],
          seed = f.data.seed,
          r = runAt(k)
        const start = structuredClone(p)
        window.stepRide = async (ms) => {
          while (ms > 0) {
            const dt = Math.min(40, ms)
            g.advance(g.now + dt)
            ms -= dt
          }
          room.last = performance.now()
          room.dirty = true
          room.tick()
          await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
          return { p, t: f.elapsed, cue: cue(r, seed, p, f.elapsed) }
        }
        await window.stepRide(6550)
        const ids = Array.from({ length: r.count }, (_, i) => i)
        const index =
          k <= 54
            ? ids.find((i) => marker(r, seed, i).x < 0)
            : k <= 56
              ? ids.find((i) => fork(r, seed, i)?.feature === 'big air')
              : k === 57
                ? ids.find((i) => sledFeature(seed, i) === 'jump')
                : 4
        if (index === undefined) throw Error('Missing feature in ' + k)
        const m = marker(r, seed, index)
        const gate = k === 55 || k === 56 ? fork(r, seed, index) : m
        const reset = (state) => {
          for (const key of Object.keys(p)) delete p[key]
          Object.assign(p, start, { speed: r.pace, chain: 3 }, state)
          return window.stepRide(0)
        }
        window.hazard = () => {
          if (k === 53) return reset({ x: r.edge - 0.06, vx: 5.6, s: m.s * 0.32 })
          if (k === 54) return reset({ x: m.x, s: m.s - 1.24 * r.pace, next: index })
          if (k <= 56) {
            const next = ids.find((i) => fork(r, seed, i)?.feature === 'rail')
            const q = fork(r, seed, next)
            return reset({ x: q.x, s: q.s - 0.27 * r.pace, next })
          }
          if (k === 57) {
            const next = ids.find((i) => sledFeature(seed, i) === 'chicane')
            const q = marker(r, seed, next)
            return reset({ x: -Math.sign(q.x) * 2.2, s: q.s - 0.24 * r.pace, next })
          }
          return reset({
            x: m.x - Math.sign(m.x) * (m.radius + 0.23),
            y: m.y,
            s: m.s - 0.04 * r.pace,
            next: index,
          })
        }
        window.landing = () => reset({ x: 0.15, s: r.length - 0.51 * r.pace, next: r.count, hits: 1 })
        const lead = k <= 54 ? 1.24 : k <= 56 ? 0.79 : 0.315
        Object.assign(p, {
          s: m.s - lead * r.pace,
          x: gate.x,
          y: gate.y,
          speed: r.pace,
          vx: 0,
          vy: 0,
          next: index,
        })
        await window.stepRide(20)
        const el = document.querySelector('#festival canvas').getBoundingClientRect()
        const { stick, action } = layout({ w: el.width, h: el.height })
        return {
          stick: { id: 1, x: el.x + stick.x, y: el.y + stick.y - 0.79 * stick.r },
          right: { id: 1, x: el.x + stick.x + 0.93 * stick.r, y: el.y + stick.y },
          neutral: { id: 1, x: el.x + stick.x, y: el.y + stick.y },
          action: { id: 2, x: el.x + action.x, y: el.y + action.y },
        }
      }
    })
    const step = (ms) => p.evaluate((ms) => window.stepRide(ms), ms)
    const cam = p.locator('.sportCamera')
    const setCamera = async (view) => {
      if ((await cam.getAttribute('data-view')) !== view) {
        if (touch) await cam.tap()
        else await p.keyboard.press('c')
        // A touch tap delivers click after the pointer events on some
        // mobile viewports. Capture only after the actual toggle.
        await p.locator('.sportCamera[data-view="' + view + '"]').waitFor({ timeout: 4200 })
        await step(0)
      }
      assert.equal(await cam.getAttribute('data-view'), view)
    }
    const session = touch ? await p.context().newCDPSession(p) : null
    const emit = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    for (const k of stops) {
      const { action, stick, right, neutral } = await p.evaluate((stop) => window.arrive(stop), k)
      const press = () => (touch ? emit('touchStart', [action]) : p.keyboard.down('Space'))
      const release = () => (touch ? emit('touchEnd', []) : p.keyboard.up('Space'))
      await setCamera('first')
      if (k === 53 && touch) {
        const rect = await cam.boundingBox()
        const eye = { id: 3, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
        await emit('touchStart', [eye])
        await emit('touchMove', [{ ...eye, y: eye.y + 88 }])
        await emit('touchEnd', [])
        await step(0)
        assert.equal(await cam.getAttribute('data-view'), 'first')
        // One thumb can stay on the steering pad while the second
        // changes views. Mobile browsers may not synthesize a click.
        await emit('touchStart', [neutral])
        for (const expected of ['third', 'first']) {
          await emit('touchStart', [neutral, eye])
          await emit('touchEnd', [eye])
          const idle = await step(0)
          assert.equal(await cam.getAttribute('data-view'), expected)
          assert.equal(idle.p.press, undefined)
        }
        await emit('touchEnd', [])
      }
      if (k === 53 && !touch) {
        await press()
        assert.ok((await step(70)).p.press)
        await p.click('#festival [data-act=settings]')
        await p.waitForSelector('.settings')
        await step(0)
        await release()
        await p.click('.settings [data-act=close]')
        await step(20)
        const resumed = await step(20)
        assert.equal(resumed.p.press, undefined)
        assert.equal(resumed.p.tricks, 0)
      }
      await snap(k + '-line')
      await press()
      if (k <= 54) {
        const loaded = await step(k === 53 ? 520 : 1430)
        assert.ok(loaded.p.press)
        if (loaded.cue > 60) await step(loaded.cue - 50)
        if (touch) await emit('touchStart', [action, stick])
        else await p.keyboard.down('w')
        await p.waitForFunction(() => window.practiceRoom.game.street.pads[0].go > 0.6, null, {
          timeout: 4500,
        })
        if (touch) await emit('touchEnd', [action])
        else await release()
        await step(240)
        if (touch) await emit('touchEnd', [])
        else await p.keyboard.up('w')
        const air = await step(k === 53 ? 396 : 58)
        assert.equal(air.p.hits, 1)
        assert.ok(air.p.y > 0.35, JSON.stringify(air))
        assert.match(air.p.style, k === 53 ? /air/i : /shifty/i, JSON.stringify(air))
        await snap(k + '-air-first')
        await setCamera('third')
        await snap(k + '-air-third')
        const result = await step(1120)
        assert.equal(result.p.tricks, 1)
        assert.ok(result.p.points > air.p.points)
      } else {
        if (k <= 56) await step(480)
        await release()
        const pass = await step(k <= 56 ? 520 : 530)
        assert.equal(pass.p.hits, 1, JSON.stringify(pass))
        await setCamera('third')
        await snap(k + '-third')
        if (k <= 56) {
          assert.deepEqual(pass.p.set.moves, ['pop'])
          assert.equal(pass.p.park, 'big air')
          const landing = await step(pass.p.set.end - pass.t + 60)
          assert.equal(landing.p.tricks, 1)
          assert.ok(landing.p.points > pass.p.points)
        } else if (k === 57) {
          assert.ok(pass.p.y > 0.3)
          const landing = await step(650)
          assert.equal(landing.p.y, 0)
          assert.ok(landing.p.points > pass.p.points)
        } else assert.equal(pass.p.tricks, 1)
      }
      await snap(k + '-exit')
      await p.evaluate(() => window.hazard())
      if (k === 53) {
        const hit = await step(181)
        assert.equal(hit.p.style, 'Wipeout')
        assert.equal(hit.p.chain, 0)
        await snap(k + '-wipeout')
        await press()
        await step(51)
        await release()
        const back = await step(831)
        assert.equal(back.p.press, undefined)
        assert.ok(back.p.x < hit.p.x - 0.84)
      } else if (k === 54) {
        await press()
        const ramp = await step(1430)
        await step(ramp.cue - 56)
        await release()
        const grab = await step(21)
        assert.ok(grab.p.airPoints > 20)
        if (touch) await emit('touchStart', [right])
        else await p.keyboard.down('d')
        await p.waitForFunction(() => window.practiceRoom.game.street.pads[0].steer > 0.8)
        let landing = grab
        for (let i = 0; i < 10 && !landing.p.landed; i++) landing = await step(126)
        if (touch) await emit('touchEnd', [])
        else await p.keyboard.up('d')
        assert.equal(landing.p.moment, 'bail', JSON.stringify(landing))
        assert.equal(landing.p.tricks, 0)
        assert.equal(landing.p.points, grab.p.points)
        await step(156)
        await snap(k + '-wipeout')
      } else if (k <= 56) {
        await press()
        await step(180)
        await release()
        const rail = await step(170)
        assert.equal(rail.p.park, 'rail')
        assert.equal(rail.p.pro, true)
        assert.ok(rail.p.set.slide)
        await snap(k + '-rail')
        await step(rail.p.set.end - rail.t - 133)
        if (touch) {
          await emit('touchStart', [action])
          await emit('touchMove', [{ ...action, x: action.x - 39 }])
          await emit('touchEnd', [])
        } else await p.keyboard.press('l')
        const late = await step(214)
        assert.ok(late.p.set.slipped, JSON.stringify(late))
        assert.equal(late.p.points, rail.p.points)
        await snap(k + '-late')
      } else {
        const hit = await step(k === 57 ? 314 : 122)
        assert.equal(hit.p.style, k === 57 ? 'Chicane hit' : 'Clipped rim')
        assert.equal(hit.p.chain, 0)
        await snap(k + '-contact')
        assert.ok((await step(755)).p.speed > hit.p.speed)
        if (k >= 58) {
          await p.evaluate(() => window.landing())
          await setCamera('first')
          await step(23)
          await snap(k + '-brakes')
          await press()
          const flare = await step(46)
          assert.ok(flare.p.flare)
          await release()
          await setCamera('third')
          const land = await step(803)
          assert.ok(land.p.finish)
          assert.equal(land.p.style, 'Bullseye')
          await snap(k + '-beach')
        }
      }
      console.log(size, k, 'both views, recovery and', touch ? 'touch' : 'keyboard', 'ok')
    }
    await session?.detach()
  } catch (e) {
    await snap('failure')
    throw e
  } finally {
    await finish()
  }
}

const browser = await launch()
try {
  const stops = (process.argv[3] || '53,54,55,56,57,58,59').split(',').map(Number)
  for (const size of (process.argv[2] || '1152x718,390x844,568x320').split(',')) {
    await tryLines(browser, size, stops)
  }
} finally {
  await browser.close()
}
