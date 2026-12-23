// Live local-room exercise. Point BASE at a Vite dev server and run
//   node tests/alpine-browser.mjs 390x844,1280x820 54,59
// Stage only the arrival. Every metre and trick goes through the real controls.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'
import { mkdir } from 'node:fs/promises'
const browser = await launch()
const args = process.argv.slice(2)
const stops = (args[1] || '54,59').split(',').map(Number)
const saveGallery = process.env.ALPINE_GALLERY === '1'
const gallery = ['surf', 'wake', 'ski', 'board', 'sled', 'glide', 'wingsuit']
if (saveGallery) await mkdir('.tmp/first', { recursive: true })
try {
  for (const size of (args[0] || '1280x820').split(',')) {
    const { p, finish, touch, snap, errors } = await solo(browser, size, {
      length: 6,
      seed: 112,
      name: 'alpine-run',
    })
    try {
      for (const k of stops) {
        const start = await p.evaluate(async (k) => {
          const { place } = await import('/shared/city.ts')
          const { stateFor } = await import('/server/festival/index.ts')
          const { marker, runAt, clamp, flight } = await import('/shared/festival/alpine-course.ts')
          const { cue, canMove } = await import('/shared/festival/alpine.ts')
          const { jumpLength } = await import('/shared/festival/freestyle.ts')
          const room = window.practiceRoom,
            g = room.game,
            t = g.street,
            w = t.w
          t.side.leave(0, true)
          delete w.hunt
          delete w.chase
          w.join = true
          w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
          const q = place(k)
          Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          g.s.sus = 0
          t.side.open(0)
          t.side.control(0, 'visit:counter')
          t.side.control(0, 'visit:solo')
          const me = g.seat('local').id
          const view = stateFor(g.s, me, t),
            other = stateFor(g.s, g.s.players[1].id, t)
          const v = w.city.guests?.[0],
            sess = w.city.sessions?.[0]
          const f = t.side.rounds.get(v?.session),
            r = runAt(k)
          window.readRide = () => {
            const a = f.data.crew[0],
              now = f.elapsed
            const end = a.next >= r.count,
              target = marker(r, f.data.seed, a.next)
            const axis = (x, pos, vel, top) =>
              clamp((((end ? 0 : x) - pos - vel * (k === 57 ? 0.27 : k === 58 ? 0.286 : 0.189)) * 2.76) / top)
            return {
              now,
              done: !v.session,
              stop: k,
              active: !!stateFor(g.s, me, t).world?.festival,
              x:
                a.set?.slide && !a.set.caught
                  ? clamp(-a.set.balance * 1.65)
                  : k === 54 && now - a.jump >= jumpLength(r, a) * 0.48 && now - a.jump < jumpLength(r, a)
                    ? 0
                    : axis(target.x, a.x, a.vx, r.steer),
              y: flight(r) ? axis(target.y, a.y, a.vy, r.steer * 0.66) : 0,
              load:
                k <= 54 &&
                now > r.start &&
                a.next < r.count &&
                a.next % 3 !== 1 &&
                cue(r, f.data.seed, a, now) > (k === 54 ? 1040 : 820) &&
                cue(r, f.data.seed, a, now) < (k === 54 ? 1470 : 1180),
              ready: canMove(r, a, now) && Math.abs(cue(r, f.data.seed, a, now)) < 169,
              p: a,
              venue: v.result,
            }
          }
          return {
            me,
            id: v?.place,
            name: q.name,
            session: sess?.members,
            crew: f?.data?.crew?.map((p) => !!p),
            projected: view.world?.festival?.kind,
            other: other.world?.festival?.kind,
            step: w.step,
          }
        }, k)
        console.log(size, k, start.name, start.projected, start.other, start.step)
        assert.equal(start.id, k)
        assert.equal(start.projected, 'alpine')
        assert.equal(start.other, undefined)
        assert.deepEqual(start.session, [0])
        assert.deepEqual(start.crew, [true, false, false, false, false, false])
        await p.waitForSelector('#festival canvas')
        const rect = await p.locator('#festival canvas').boundingBox()
        const { width: w, height: h } = rect
        const label = gallery[k - 53]
        const shot = (name, save = false) =>
          p.screenshot({
            path:
              save && saveGallery
                ? '.tmp/first/alpine-' + name + (touch ? '-phone' : '') + '.jpg'
                : '.tmp/alpine-run/' + size + '-' + label + '-' + name + '.jpg',
            quality: 92,
          })
        if (k === 55) {
          await p.waitForTimeout(1470)
          await shot('gondola', true)
        }
        await p.waitForSelector('#festival aside[hidden]', { state: 'attached' })
        const session = touch ? await p.context().newCDPSession(p) : null
        const held = new Set()
        const emit = async (type, touchPoints) =>
          session.send('Input.dispatchTouchEvent', { type, touchPoints })
        const radius = w < 530 ? Math.max(44, Math.min(58, w * 0.147)) : 56
        const x = rect.x + radius + (w < 355 ? 8 : 11) + 7,
          y = rect.y + h - radius - (w < 355 ? 8 : 11) - 10
        const stick = (dx = 0, dy = 0) => ({ x: x + dx * radius * 0.734, y: y - dy * radius * 0.734, id: 1 })
        const action = { x: w - x, y, id: 2 }
        if (touch) await emit('touchStart', [stick()])
        const features = new Set(),
          loaded = new Set(),
          simple = new Set()
        let pressing = false
        const realStart = Date.now()
        let next = false,
          frames = 0,
          taken = false,
          later = false,
          record = -1
        while (Date.now() - realStart < 100000) {
          const a = await p.evaluate(() => readRide())
          if (a.done) {
            console.log('finished', k, frames, a.p.hits, a.p.tricks, a.p.points, a.venue)
            assert.ok(a.venue)
            assert.ok(a.p.finish)
            if (k <= 54) {
              console.log('Charged moves', loaded.size, 'tap moves', simple.size)
              assert.ok(loaded.size >= 3, 'charge and release moves missing')
              assert.ok(simple.size >= 1, 'single tap option missing')
            }
            assert.ok(a.p.tricks >= 3)
            assert.ok(a.venue.rows[0].score >= 60)
            assert.ok(a.p.hits >= 7)
            next = true
            break
          }
          if (a.active && a.p.finish) {
            await p.waitForTimeout(185)
            continue
          }
          assert.ok(a.active, 'lost venue projection')
          const { x: dx, y: dy, ready } = a
          if (k <= 54 && a.p.move >= 0 && a.p.flow !== undefined)
            (a.p.flow > 0.48 ? loaded : simple).add(a.p.move)
          const hold = a.load && !pressing && !ready
          const lift = pressing && (ready || (a.p.press === undefined && !a.load))
          if (touch) {
            await emit('touchMove', pressing ? [stick(dx, dy), action] : [stick(dx, dy)])
            if (hold) await emit('touchStart', [stick(dx, dy), action])
            else if (lift) await emit('touchEnd', [action])
            else if (ready) {
              await emit('touchStart', [stick(dx, dy), action])
              // CDP expects the ending touch here. Keep the steering finger down.
              await emit('touchEnd', [action])
            }
          } else {
            const wants = { KeyD: dx > 0.29, KeyA: dx < -0.29, KeyW: dy > 0.29, KeyS: dy < -0.29 }
            for (const [key, want] of Object.entries(wants)) {
              if (want && !held.has(key)) {
                await p.keyboard.down(key)
                held.add(key)
              } else if (!want && held.has(key)) {
                await p.keyboard.up(key)
                held.delete(key)
              }
            }
            if (hold) await p.keyboard.down('Space')
            else if (lift) await p.keyboard.up('Space')
            else if (ready) await p.keyboard.press('Space')
          }
          if (hold) pressing = true
          if (lift) pressing = false
          if (
            saveGallery &&
            a.p.park &&
            a.now - a.p.jump >= 204 &&
            a.now - a.p.jump < 559 &&
            !features.has(a.p.park)
          ) {
            features.add(a.p.park)
            await shot(a.p.park.replace(' ', '-'))
          }
          if (!taken && a.now > 1640) {
            await shot(label, true)
            taken = true
          }
          if (a.p.tricks > 0 && !later && a.now - a.p.move > 225 && a.now - a.p.move < 460) {
            await shot('trick')
            later = true
          }
          if (a.now > 14000 && record === -1) {
            record = 1
            await shot('middle')
          }
          if (a.now > 27000 && record === 1) {
            record = 2
            await shot('late')
          }
          frames++
          await p.waitForTimeout(83)
        }
        if (touch) {
          await emit('touchEnd', [])
          await session.detach()
        } else {
          if (pressing) await p.keyboard.up('Space')
          for (const key of held) await p.keyboard.up(key)
        }
        assert.ok(next)
        await p.waitForSelector('#festival', { state: 'detached' })
        await shot('result')
      }
    } catch (e) {
      console.log('errors', errors)
      await snap('room-fail')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
