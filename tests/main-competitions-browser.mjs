// BASE=http://127.0.0.1:4761/ node tests/main-competitions-browser.mjs 390x844 1360x820
// The dev-only LocalRoom fixture supplies a crew at the entrance. All actions
// after check-in come through the production keyboard or touch listeners.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const sizes = process.argv.slice(2)
const scenes = (process.env.SCENES || 'road,0,2,4,6,8').split(',')
const browser = await launch()
try {
  for (const size of sizes.length ? sizes : ['390x844', '1360x820']) {
    const { p, tap, touch, finish, errors, snap } = await solo(browser, size, { name: 'main-competitions' })
    p.setDefaultTimeout(30000)
    const cdp = touch && (await p.context().newCDPSession(p))
    const fingers = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const point = async (selector, id = 1) => {
      const b = await p.locator(selector).boundingBox()
      assert(b, 'No visible ' + selector)
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id }
    }
    const hold = async (key, selector) => {
      if (touch) await fingers('touchStart', await point(selector))
      else await p.keyboard.down(key)
    }
    const release = async (key) => {
      if (touch) await fingers('touchEnd')
      else await p.keyboard.up(key)
    }
    const press = (key, selector) => (touch ? tap(selector) : p.keyboard.press(key))
    const stick = async (dx, dy, key) => {
      if (!touch) return p.keyboard.down(key)
      const origin = await point('#joystick')
      await fingers('touchStart', origin)
      await fingers('touchMove', { ...origin, x: origin.x + dx, y: origin.y + dy })
    }
    const visible = async (selector) => {
      await p.waitForSelector(selector)
      const invalid = await p.locator(selector).evaluate((el) => {
        const b = el.getBoundingClientRect()
        const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
        if (!el.contains(top)) return 'covered by ' + top?.outerHTML.slice(0, 135)
        return b.x < -1 || b.y < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1
          ? 'outside viewport'
          : ''
      })
      assert(!invalid, selector + ' ' + invalid)
    }
    const clearAim = async () => {
      if (!touch) return
      await visible('#partyActions [data-role=centre]')
      const overlap = await p.locator('#activity').evaluate((el) => {
        const a = el.getBoundingClientRect()
        return ['#partyActions', '#joystick', '#use'].find((selector) => {
          const b = document.querySelector(selector).getBoundingClientRect()
          return (
            b.width &&
            b.height &&
            b.left < a.right &&
            b.right > a.left &&
            b.bottom > a.top &&
            b.top < a.bottom
          )
        })
      })
      assert(!overlap, 'Activity HUD covers ' + overlap)
    }
    const info = () =>
      p.evaluate(() => {
        const g = window.practiceRoom.game,
          w = g.street.w,
          me = w.people[0]
        return {
          step: w.step,
          stop: w.stop,
          x: me.x,
          z: me.z,
          tries: me.tries,
          work: me.work,
          speed: me.seat === 0 ? w.van.speed : me.speed,
          score: g.s.players[0].score,
          road:
            w.step === 'road'
              ? {
                  input: g.street.pads[0],
                  speed: w.fleet?.[0].speed,
                  seated: me.seat,
                  driver: g.s.players[0].online,
                  parked: w.parkedFleet,
                  takeover: w.takeover,
                  time: g.now,
                  call: me.phone?.state,
                  busy: [w.incident?.kind, !!w.raid, !!w.jail, !!w.hunt],
                  brake: w.van.braking,
                }
              : undefined,
          status: document.querySelector('#playHint')?.textContent,
          action: document.querySelector('#action')?.textContent,
        }
      })
    try {
      for (const scene of scenes) {
        const stop = Number(scene)
        await p.evaluate(async (scene) => {
          const { place } = await import('/shared/city.ts')
          const g = window.practiceRoom.game,
            t = g.street,
            w = t.w
          // Practice freezes street travel outside an activity.
          t.practice = scene !== 'road'
          delete w.hunt
          delete w.chase
          w.join = true
          w.parked = false
          w.trackStart = w.goal = w.delay = 0
          w.city.pin = w.trip = w.stop = Number(scene) || 0
          const q = place(w.stop)
          w.sign = q.name
          const origin = scene === 'road' ? { x: 326, z: -146.48 } : { x: q.x - 2, z: q.road + 2.48 }
          Object.assign(w.van, origin, { yaw: Math.PI / 2, speed: 0, slide: 0, steering: 0 })
          w.checkpoint = { ...w.van }
          w.people.forEach((d, j) =>
            Object.assign(d, {
              seat: j,
              kart: -1,
              inside: false,
              stamp: 0,
              finish: 0,
              tries: 0,
              until: 0,
              yaw: 0,
              pitch: -0.1,
              carry: -1,
              firedAt: undefined,
              beam: undefined,
              throws: undefined,
            }),
          )
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          g.s.sus = 0
          if (scene !== 'road') {
            t.enterVenue(w.people[0])
            if (!w.stop) w.people.forEach((_, j) => t.mount(j, j))
            else w.people.forEach((_, j) => t.outing.use(j, 'order'))
          }
        }, scene)
        if (scene === 'road' || stop === 0) {
          // The hunt also uses the driving class. Wait for road input to
          // take over. Near a shop the task can name the local storefront.
          await p.waitForSelector(scene === 'road' ? '#fp.driving:not(.hunting)' : '#fp.kartGrid.driving')
          if (touch) await visible('#pedals [data-role=KeyW]')
          await hold('w', '#pedals [data-role=KeyW]')
          if (scene === 'road') {
            await p.waitForFunction(() => window.practiceRoom.game.street.w.van.speed > 2, null, {
              timeout: 6500,
            })
            if (touch) {
              const gas = await point('#pedals [data-role=KeyW]')
              const wheel = await point('#joystick', 2)
              await fingers('touchStart', gas, wheel)
              await fingers('touchMove', gas, { ...wheel, x: wheel.x + 29 })
            } else await p.keyboard.down('d')
            await p.waitForFunction(() => window.practiceRoom.game.street.w.van.steering > 0.08)
            if (!touch) await p.keyboard.up('d')
            await release('w')
            await hold('Space', '#pedals [data-role=Space]')
            await p.waitForFunction(() => Math.abs(window.practiceRoom.game.street.w.van.speed) < 0.18)
            await release('Space')
            await hold('s', '#pedals [data-role=KeyS]')
            await p.waitForFunction(() => window.practiceRoom.game.street.w.van.speed < -0.65)
            await release('s')
          } else {
            await p.waitForSelector('#fp.kartRun')
            await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].speed > 5)
            await release('w')
            assert(await p.textContent('#kartCue'))
          }
        } else {
          await p.waitForFunction((k) => {
            const g = window.practiceRoom.game,
              w = g.street.w
            return document.querySelector('#fp')?.dataset.activity === k && w.goal && g.now > w.goal + 560
          }, scene)
          if (stop === 6)
            await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].carry === 6)
          if (touch) await visible('#use')
          if (stop === 2) {
            await hold('e', '#use')
            await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].tries >= 2)
            await release('e')
          } else if (stop === 4) {
            if (touch) await visible('#joystick')
            await stick(0, -42, 'w')
            await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].z > -17.15)
            await release('w')
            await p.waitForFunction(() => !window.practiceRoom.game.street.w.people[0].axeStep)
            await clearAim()
            await press('q', '[data-role=centre]')
            await snap('axe-aim')
            await press('e', '#use')
            await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].work === 1)
            assert.equal((await info()).score, 10)
          } else if (stop === 6) {
            await clearAim()
            await press('q', '[data-role=centre]')
            await snap('shoal')
            await press('e', '#use')
            await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].work === 1)
            await snap('cast')
            await p.waitForFunction(() => {
              const g = window.practiceRoom.game
              return g.now > g.street.w.people[0].until
            })
            if (touch) {
              await visible('#joystick')
              const reel = await point('#use')
              const rod = await point('#joystick', 2)
              await fingers('touchStart', reel, rod)
              await fingers('touchMove', reel, { ...rod, x: rod.x + 37 })
            } else {
              await p.keyboard.down('e')
              await p.keyboard.down('d')
            }
            await p.waitForFunction(() => {
              const me = window.practiceRoom.game.street.w.people[0]
              return me.line?.rod > 0.055 && me.energy > 0.32
            })
            if (!touch) await p.keyboard.up('d')
            const tension = (high) =>
              p.waitForFunction((high) => {
                const me = window.practiceRoom.game.street.w.people[0]
                return !me.line || (high ? me.energy > 0.57 : me.energy < 0.32)
              }, high)
            for (let cycle = 0; cycle < 7; cycle++) {
              await tension(true)
              await release('e')
              await tension(false)
              if (!(await info()).work) break
              await hold('e', '#use')
            }
            assert.ok((await info()).score > 0, 'Fish not landed')
          } else {
            if (touch) await visible('#joystick')
            await hold('e', '#use')
            await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].saddle?.gripping)
            await release('e')
            if (!touch) await p.keyboard.down('w')
            await stick(-36, -29, 'a')
            await p.waitForFunction(() => {
              const me = window.practiceRoom.game.street.w.people[0]
              return me.work < -0.28 && me.saddle?.posture > 0.21
            })
            await release('a')
            if (!touch) await p.keyboard.up('w')
          }
          const invalid = await p.locator('#activity').evaluate((el) => {
            const b = el.getBoundingClientRect()
            if (b.left < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.top < -1)
              return 'outside viewport'
            const j = document.querySelector('#journey').getBoundingClientRect()
            if (j.width && j.bottom > b.top && j.right > b.left && j.left < b.right && j.top < b.bottom)
              return 'covers journey display'
          })
          assert(!invalid, 'Activity HUD ' + invalid)
        }
        await snap(scene)
        if (stop === 6) {
          // Keep the real catch and move the charter clock to its final
          // seconds. No new cast may start before the trip back to shore.
          const landed = await info()
          await p.evaluate(() => {
            const g = window.practiceRoom.game
            g.street.w.limit = g.s.end = g.now + 10800
          })
          await p.waitForFunction(() => {
            const me = window.practiceRoom.game.street.w.people[0]
            return me.carry < 0 && document.querySelector('#playTitle')?.textContent === 'Lines in'
          })
          await snap('stow')
          if (!touch) await p.keyboard.press('e')
          else assert(!(await p.locator('#use').isVisible()), 'Stowed rod still offers a cast')
          await p.waitForFunction(
            () => document.querySelector('#playTitle')?.textContent === 'Back to the pier',
          )
          assert.equal((await info()).tries, landed.tries)
          assert.equal((await info()).score, landed.score)
        }
        console.log('PASS', size, scene, JSON.stringify(await info()))
      }
    } catch (error) {
      console.error('FAIL', size, error, errors, await info())
      await snap('failure')
      process.exitCode = 1
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
