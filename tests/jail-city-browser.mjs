// Run against the dev game with BASE set to the local Vite URL.
// Only seed the street state. Entry, movement, interaction and escape go
// through the real client, keyboard and simultaneous touch events.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const browser = await launch()
try {
  for (const shape of process.argv.length > 2 ? process.argv.slice(2) : ['1280x798', '390x844', '844x390']) {
    const { p, touch, snap, finish, errors } = await solo(browser, shape, { name: 'jail-city', seed: 8123 })
    const cdp = touch ? await p.context().newCDPSession(p) : undefined
    const tap = (sel) => (touch ? p.tap(sel) : p.click(sel))
    const use = () => (touch ? tap('#use') : p.keyboard.press('e'))
    const move = (type, ...touchPoints) =>
      cdp.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints })
    const pause = (ms) => p.waitForTimeout(ms)
    const centre = async (sel, id) => {
      const box = await p.locator(sel).boundingBox()
      assert.ok(box, 'Missing control ' + sel)
      return { id, x: box.x + box.width * 0.5, y: box.y + box.height * 0.5, force: 1, radiusX: 5, radiusY: 5 }
    }
    const wait = (check, arg) => p.waitForFunction(check, arg, { timeout: 14000, polling: 25 })
    const walk = async () => {
      if (touch) {
        const joy = await centre('#joystick', 1),
          aim = await centre('#partyActions [data-role=centre]', 2)
        await move('Start', joy, aim)
        await move('Move', { ...joy, y: joy.y - 72 }, aim)
      } else {
        await p.keyboard.down('q')
        await p.keyboard.down('Shift')
        await p.keyboard.down('w')
      }
    }
    const stop = async () => {
      if (touch) await move('End')
      else for (const key of ['w', 'Shift', 'q']) await p.keyboard.up(key)
      await pause(105)
    }
    const until = async (label) => {
      await walk()
      await wait((text) => {
        const el = document.querySelector('#use')
        return el && !el.hidden && el.textContent.toLowerCase().includes(text)
      }, label)
      await stop()
    }
    const init = async () => {
      await p.evaluate(async () => {
        const g = practiceRoom.game,
          t = g.street,
          w = t.w
        const { place, precinct } = await import('/shared/city.ts'),
          q = place(precinct)
        const { stateFor } = await import('/server/festival/index.ts')
        delete w.hunt
        delete w.chase
        w.join = true
        w.people.forEach((a, i) => Object.assign(a, { seat: i, stamp: 0, inside: false, speed: 0 }))
        Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        // Released humans choose where to go. Bots automatically board again.
        g.s.players[4].online = true
        t.outing.lose(4, 'Road pursuit')
        Object.assign(w.people[4], { seat: -1, arrestedAt: g.now - 9000 })
        window.lockup = { g, t, w, q, view: (i = 0) => stateFor(g.s, g.s.players[i].id, t).world }
      })
    }
    try {
      await init()
      await wait(() => document.querySelector('#use')?.textContent.includes('Break into jail'))
      await snap('gate')
      await use()
      await p.waitForSelector('#fp.jail')
      await pause(370)
      await snap('inside')
      if (touch) {
        const fit = await p.evaluate(() => {
          const box = id => document.getElementById(id).getBoundingClientRect()
          return box('journey').bottom + 12 < box('joystick').top &&
            box('notice').bottom <= box('navpoint').top
        })
        assert.ok(fit,'The notice, turn marker and movement controls need clear space')
      }
      assert.match(await p.innerText('#goal'), /cap/i)
      await until('page guards')
      await snap('intercom')
      await use()
      await wait(() => !!lockup.view().jail?.radioUntil)
      await until('take cell key')
      await snap('key')
      await use()
      await wait(() => lockup.view().jail?.carrier === 0)
      await until('unlock cell')
      await snap('cell')
      await use()
      await wait(() => lockup.view().jail?.opened)
      await until('get everyone out')
      await snap('escort')
      await use()
      await wait(() => !lockup.view().jail)
      await pause(450)
      await snap('released')
      const result = await p.evaluate(() => {
        const { w, q, g } = lockup
        return {
          street: w.step,
          guest: w.city.guests[0],
          people: [0, 4].map((i) => ({
            seat: w.people[i].seat,
            gap: Math.hypot(q.x - w.people[i].x, q.z - w.people[i].z),
            caught: g.s.players[i].caught,
          })),
        }
      })
      assert.equal(result.street, 'road')
      assert.equal(result.guest, undefined)
      assert.ok(
        result.people.every((a) => a.seat < 0 && !a.caught && a.gap < 5),
        JSON.stringify(result),
      )
      // Another outing, this time without a page. Select the disguise
      // *before* engaging Aim. No changes to position once on the floor.
      await p.evaluate(() => {
        const { g, t, w } = lockup
        w.city.outing++
        t.outing.lose(4, 'Road pursuit')
        w.people[4].arrestedAt = g.now - 9000
      })
      await wait(() => document.querySelector('#use')?.textContent.includes('Break into jail'))
      await use()
      await p.waitForSelector('#fp.jail')
      if (touch) await tap('#partyActions [data-role=crouch]')
      else await p.keyboard.press('c')
      await wait(() => document.querySelector('#task').textContent.includes('cap'))
      await until('wear doughnut cap')
      await snap('cap')
      await use()
      await wait(() => lockup.view().jail?.cap === 0)
      await until('take cell key')
      assert.equal(await p.evaluate(() => lockup.view().jail.radioUntil), 0)
      await use()
      await wait(() => lockup.view().jail?.carrier === 0)
      await until('cut lights')
      await use()
      await wait(() => lockup.view().jail?.darkUntil > lockup.g.now)
      await until('unlock cell')
      await snap('dim')
      await use()
      await wait(() => lockup.view().jail?.opened)
      await until('get everyone out')
      await use()
      await wait(() => !lockup.view().jail)
      assert.equal(await p.evaluate(() => lockup.g.s.players[4].caught), '')
      await pause(270)
      // This outing puts the same screen in the captive's role.
      await p.evaluate(() => {
        const { g, t, w, q } = lockup
        w.city.outing++
        t.outing.lose(0, 'Road pursuit')
        w.people[0].arrestedAt = g.now - 8900
        const next = g.s.players[2]
        next.online = true
        Object.assign(w.people[2], { x: q.x, z: q.z + 1.8, stamp: 0, seat: -1 })
        t.control(next, {
          type: 'control',
          value: { seq: t.pads[2].seq + 2, use: 'jailEnter', yaw: 0, pitch: 0, steer: 0, go: 0 },
        })
      })
      await p.waitForSelector('#fp.jail.watch #jailKnock')
      await pause(300)
      await snap('prisoner')
      if (touch) await tap('#jailKnock')
      else await p.keyboard.press('e')
      await wait(() => lockup.view(2).jail?.knocked)
      const joined = await p.evaluate(() => {
        const { g, t, q, w, view } = lockup,
          crew = view(2).jail
        const next = g.s.players[3]
        next.online = true
        Object.assign(w.people[3], { x: q.x + 1, z: q.z + 1.8, stamp: 0, seat: -1 })
        t.control(next, {
          type: 'control',
          value: { seq: t.pads[3].seq + 2, use: 'jailEnter', yaw: 0, pitch: 0, steer: 0, go: 0 },
        })
        const other = view(3).jail
        return {
          members: other?.members,
          same: crew === other,
          knocked: other?.knocked,
          driver: view(1).jail,
        }
      })
      assert.deepEqual(joined, { members: [2, 3], same: true, knocked: true, driver: undefined })
      await pause(170)
      await snap('team')
      await p.evaluate(async () => {
        const { g, t, view } = lockup
        const { cellDoor } = await import('/shared/jail.ts')
        const room = view(2)
        for (const [where, use] of [
          [room.jail.key, 'jailKey'],
          [cellDoor, 'jailOpen'],
        ]) {
          Object.assign(room.people[2], where)
          t.control(g.s.players[2], {
            type: 'control',
            value: { seq: t.pads[2].seq + 1, use, yaw: 0, pitch: 0, steer: 0, go: 0 },
          })
        }
      })
      await p.waitForSelector('#jailKnock:has-text("Duck together")')
      await snap('duck')
      if (touch) await tap('#jailKnock')
      else await p.keyboard.press('e')
      await wait(() => lockup.view(2).jail?.ducked?.includes(0))
      await p.waitForSelector('#jailKnock', { state: 'detached' })
      console.log(shape, 'rescue and captive inputs passed', result)
    } catch (error) {
      console.log(errors)
      console.log(
        await p
          .evaluate(() => {
            const { view, w, g, t } = lockup,
              screen = view(),
              j = screen.jail,
              p = screen.people[0]
            return {
              j,
              p: { x: p.x, z: p.z, speed: p.speed, yaw: p.yaw },
              stamp: p.stamp,
              now: g.now,
              pad: t.pads[0],
              street: w.step,
              alert: w.message,
              why: g.s.players[0].caught,
              ui: document.body.innerText.slice(0, 480),
            }
          })
          .catch(() => ''),
      )
      await snap('failure')
      throw error
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
