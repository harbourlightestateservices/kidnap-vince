// BASE=http://127.0.0.1:4782/ node tests/pier-browser.mjs 390x844 1360x820
// Select, aim, cast, strike, mount the ski and ride the bull through the
// game controls. Advance practice time explicitly to catch each phase.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const browser = await launch()
const sizes = process.argv.slice(2)
const reduced = process.env.PIER_REDUCED === '1'
try {
  for (const size of sizes.length ? sizes : ['390x844', '1360x820']) {
    const { p, finish, snap, touch } = await solo(browser, size, { name: reduced ? 'pier-low' : 'pier-fight' })
    try {
      p.setDefaultTimeout(12000)
      if (reduced) {
        await p.locator('#fp [data-act=settings]').click()
        await p.locator('[data-setting=motion]').check()
        await p.locator('[data-setting=low]').check()
        await p.locator('.settings [data-act=close]').click()
      }
      await p.evaluate(async () => {
        const room = window.practiceRoom
        clearInterval(room.timer)
        const { Game } = await import('/server/game.ts')
        const { startActivity } = await import('/src/quick-activity.ts')
        const { names } = await import('/shared/data.ts')
        const { bluefin, castPlan, fishRun } = await import('/shared/charter.ts')
        const { angle } = await import('/shared/sim.ts')
        const { Stage } = await import(
          performance.getEntriesByType('resource').find(a => a.name.includes('/src/stage.ts')).name
        )
        const draw = Stage.prototype.draw
        window.framesRendered = 0
        Stage.prototype.draw = function (now) {
          const result = draw.call(this, now)
          window.framesRendered++
          window.actualMotion = this.reduced
          return result
        }
        const start = id => {
          const game = (room.game = new Game(613))
          room.training = id
          game.s.solo = true
          game.s.night = 11
          game.join('local', 'Captain')
          game.input('local', { type: 'claim', value: names[0] })
          game.advance(600)
          if (!startActivity(game, id)) throw Error('No activity ' + id)
          game.advance(game.now + 40)
          return game
        }
        let g = start(6)
        const publish = () => {
          room.setPaused(true)
          room.dirty = true
          room.tick()
          room.setPaused(false)
        }
        window.pier = (command, ms = 0) => {
          if (command === 'bull') g = start(8)
          const t = g.street, w = t.w, q = w.people[0]
          if (command === 'aim') {
            const seconds = (g.now - w.goal) / 1000
            const mark = bluefin(w, seconds)
            const aim = { yaw: mark.yaw, pitch: (mark.range - 11) / 14 }
            const { drift } = castPlan(w, seconds, aim, 'Jig')
            return [angle(aim.yaw - drift - q.yaw), aim.pitch - q.pitch]
          }
          if (command === 'raid') {
            // Practice suppresses patrol ticks. Resume the normal street
            // rules for the intrusion and its return to the same line.
            t.practice = false
            t.raid.begin()
          }
          const target = command === 'round' ? w.goal + ms : command === 'bite' ? q.until + ms : g.now + ms
          for (let k = 0; k < 950 && g.now < target; k++) {
            // Once on the ski, use the same sampled pad as the server tests.
            // Stay on the throttle, then reel in the green on the way back.
            if (command === 'escape' || command === 'land') {
              if (command === 'escape' ? !w.raid : !q.work) break
              const fish = fishRun(q, g.now)
              t.control(g.s.players[0], { type: 'control', value: {
                seq: t.pads[0].seq + 1, yaw: w.raid ? 0 : fish.yaw, pitch: q.pitch,
                go: w.raid ? 1 : 0, steer: 0, hold: !w.raid && q.energy < (fish.running ? 0.4 : 0.57),
              } })
            }
            g.advance(Math.min(target, g.now + 40))
          }
          publish()
          return {
            frame: window.framesRendered, state: w.step, tag: q.tag, saddle: q.saddle, off: q.finish,
            line: w.stop === 6 ? structuredClone([q.tackle, q.line, q.energy, q.work, fishRun(q, g.now)]) : undefined,
            caught: g.s.players[0].score, kg: q.progress, aboard: w.raid?.pursuit?.boarded[0],
          }
        }
      })
      const step = async (cmd, ms, shot) => {
        const a = await p.evaluate(([c, t]) => window.pier(c, t), [cmd, ms])
        await p.waitForFunction(n => window.framesRendered >= n + 3, a.frame)
        if (shot) await snap(shot)
        return a
      }
      const cdp = touch && await p.context().newCDPSession(p)
      const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
        type, touchPoints: x ? [{ x, y, id: 1 }] : [],
      })
      const press = () => touch ? p.tap('#use') : p.keyboard.press('e')
      await step('round', 115, 'boarding')
      await step('round', 5460, 'charter')
      if (reduced) assert.equal(await p.evaluate(() => window.actualMotion), true)
      await step('round', 22300)
      const { width, height } = p.viewportSize()
      const x = Math.floor(width * 0.56), y = Math.floor(height * 0.46)
      if (touch) {
        const rail = await p.locator('#joystick').boundingBox()
        await p.touchscreen.tap(rail.x + rail.width * 0.92, rail.y + rail.height / 2)
      } else await p.keyboard.press('d')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].tackle.lure === 'Jig')
      await step('draw', 0, 'jig')
      const [turn, lift] = await p.evaluate(() => window.pier('aim'))
      if (touch) {
        const scale = Math.min(1.12, Math.max(0.85, 390 / width))
        await finger('touchStart', x, y)
        await finger('touchMove', x + turn / (0.0045 * scale), y)
        await finger('touchMove', x + turn / (0.0045 * scale), y - lift / (0.0038 * scale))
        await finger('touchEnd')
      } else {
        await p.mouse.click(x, y)
        await p.waitForFunction(() => !!document.pointerLockElement)
        await p.mouse.move(x + turn / 0.00245, y - lift / 0.00224, { steps: 5 })
      }
      await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].pitch > 0.06)
      await step('draw', 0)
      assert.match(await p.locator('#playTitle').textContent(), /Bluefin/)
      await snap('on-target')
      await press()
      await p.waitForFunction(() => !!window.practiceRoom.game.street.w.people[0].work)
      const cast = await step('draw', 710, 'flight')
      assert.equal(cast.line[1].fish, 'Bluefin')
      await step('bite', 40)
      if (touch) {
        const button = await p.locator('#use').boundingBox()
        await finger('touchStart', button.x + button.width / 2, button.y + button.height / 2)
      } else await p.keyboard.down('e')
      const first = await step('draw', 320, 'strike')
      assert.equal(first.line[1].strike, true)
      if (touch) await finger('touchEnd')
      else await p.keyboard.up('e')
      await p.waitForFunction(() => !window.practiceRoom.game.street.pads[0].hold)
      const warning = await step('bite', 1160, 'dive-warning')
      assert.equal(warning.line[4].warning, true)
      await step('raid', 0, 'patrol')
      await press()
      const ski = await step('draw', 70, 'ski')
      assert.equal(ski.aboard, true)
      const resumed = await step('escape', 30000, 'resume')
      assert.equal(resumed.state, 'activity')
      assert.deepEqual(resumed.line, warning.line)
      const dive = await step('land', 940, 'dive')
      assert.equal(dive.line[4].running, true)
      if (touch && dive.line[2] >= 0.26) assert.match(await p.locator('#use').textContent(), /Release/)
      const catchResult = await step('land', 23000)
      assert.equal(catchResult.caught, cast.kg)
      assert.equal(catchResult.line[1], undefined)
      await step('draw', 440, 'net')
      console.log('PASS', size, catchResult.tag, 'through patrol')

      // Use short chunks while a control is held so the production input
      // timeout and the real browser's 60 ms input sampling stay in sync.
      await step('bull')
      await step('round', 1130)
      const ride = async (ms, shot) => {
        let state
        while (ms > 0) {
          await p.waitForFunction(() => {
            const game = window.practiceRoom.game
            return game.street.pads[0].time === game.now
          })
          state = await step('draw', Math.min(ms, 320), ms <= 320 ? shot : undefined)
          ms -= 320
        }
        return state
      }
      const centre = async (selector, id) => {
        const r = await p.locator(selector).boundingBox()
        return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 }
      }
      const lean = async (dir, ms, shot) => {
        if (touch) {
          const stick = await centre('#joystick', 1)
          const grip = dir ? [] : [await centre('#use', 2)]
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick, ...grip] })
          const motion = { ...stick, x: stick.x + dir * 55, y: stick.y - (dir ? 0 : 55) }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [motion, ...grip] })
        } else {
          await p.keyboard.down(dir === 0 ? 'w' : dir < 0 ? 'a' : 'd')
          if (!dir) await p.keyboard.down('e')
        }
        await p.waitForFunction(side => {
          const pad = window.practiceRoom.game.street.pads[0]
          return side ? pad.steer * side > 0.91 : pad.go > 0.9 && pad.hold
        }, dir)
        const state = await ride(ms, shot)
        if (dir === 0) {
          assert.match(await p.locator('#skillCue').textContent(), /Forward/)
          assert.equal(state.saddle.gripping, true)
          const buck = await ride(1060, 'bull-clean')
          assert.equal(buck.saddle.chain, 1)
        }
        if (touch) await finger('touchEnd')
        else {
          await p.keyboard.up(dir === 0 ? 'w' : dir < 0 ? 'a' : 'd')
          if (!dir) await p.keyboard.up('e')
        }
        await p.waitForFunction(() => {
          const pad = window.practiceRoom.game.street.pads[0]
          return !pad.steer && !pad.go && !pad.hold
        })
        return state
      }
      await lean(-1, 580)
      await step('round', 4250)
      await lean(0, 1280, 'bull-cue')
      const thrown = await lean(1, 1000)
      assert.equal(thrown.off, 1)
      await step('draw', 270, 'bull-spill')
      await step('draw', 720, 'bull-mat')
      const seated = await step('draw', 1790, 'bull-remount')
      assert.equal(seated.off, 0)
      assert.equal(seated.saddle.clean, 1)
      console.log('PASS', size, 'bull grip, forward, spill and remount')
    } catch (e) {
      console.error('FAIL', size, await p.evaluate(() => {
        const w = window.practiceRoom.game.street.w
        const q = w.people[0]
        return { step: w.step, tag: q.tag, aim: [q.yaw, q.pitch], lure: q.tackle,
          title: document.querySelector('#playTitle')?.textContent }
      }))
      await snap('failure')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
