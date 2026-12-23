// Run against a loopback dev server with GAME_TEST=1 and GAME_SPEED=1.
// The dev scenario puts both people in a venue. Every input after that
// travels through the browser controls and two real private room sockets.
import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await launch()
const root = new URL(process.env.BASE || 'http://127.0.0.1:4731/')
const kinds = {
  1: 'counter',
  3: 'counter',
  5: 'counter',
  7: 'counter',
  16: 'break',
  17: 'break',
  18: 'break',
  19: 'break',
  20: 'break',
  21: 'break',
  51: 'court',
  52: 'workout',
  53: 'alpine',
  54: 'alpine',
  55: 'alpine',
  56: 'alpine',
  57: 'alpine',
  58: 'alpine',
  59: 'alpine',
  61: 'sports',
  62: 'tabletop',
  63: 'skate',
}
const dir = process.env.SPORTS_CLIMB === '1' ? '.tmp/climbing/online' : '.tmp/team-sports'
await mkdir(dir, { recursive: true })
const taps = (p, guest) => async (sel) => (guest ? p.tap(sel) : p.click(sel))
try {
  for (const k of (process.argv[2] || Object.keys(kinds).join(',')).split(',').map(Number)) {
    const host = await browser.newPage({ viewport: { width: 1360, height: 810 } })
    const guest = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const people = [host, guest],
      errors = []
    const frame = (p) => p.evaluate(() => window.ctrl?.state?.world?.festival)
    const capture = (suffix) =>
      Promise.all(
        people.map((p, i) =>
          p.screenshot({ path: dir + '/' + k + (i ? '-phone' : '-desktop') + suffix + '.jpg', quality: 92 }),
        ),
      )
    try {
      for (const p of people) {
        const touch = p === guest,
          tap = taps(p, touch)
        p.setDefaultTimeout(23500)
        p.on('pageerror', (e) => {
          if (!e.stack?.includes('/@vite/client')) errors.push(e.message)
        })
        const query = touch
          ? 'room=' + (await host.textContent('#roomcode'))
          : 'scenario=' + (100 + k) + '&seed=441'
        await p.goto(new URL('?' + query, root).href, { waitUntil: 'domcontentloaded' })
        if (!touch) await tap('[data-go=host]')
        await p.fill('#nick', touch ? 'Casey' : 'Avery')
        await tap('[data-act=enter]')
        await p.waitForSelector('#roomcode')
        await p.waitForSelector('[data-act=style]:enabled')
        await p.evaluate(async () => {
          const src = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/drive.ts'))
          const { Controls } = await import(src.name)
          const active = Controls.prototype.active
          Controls.prototype.active = function () {
            window.ctrl = this
            return active.call(this)
          }
          const c = CanvasRenderingContext2D.prototype,
            draw = c.fillText
          window.seen = {}
          c.fillText = function (label, x, y, ...a) {
            if (this.canvas.closest('#festival')) window.seen[label] = { x, y }
            return draw.call(this, label, x, y, ...a)
          }
        })
      }
      await guest.tap('[data-act=ready]')
      await host.click('[data-act=ready]')
      await host.click('[data-act=start]')
      const wait = (fn) => Promise.all(people.map((p) => p.waitForFunction(fn)))
      await wait(() => window.ctrl?.state?.world?.festival?.elapsed >= 540)
      for (const p of people) assert.equal((await frame(p)).kind, kinds[k])
      const canvas = await guest.locator('#festival canvas').boundingBox()
      const tap = (x, y) => guest.touchscreen.tap(canvas.x + x, canvas.y + y)
      const d = (await frame(host)).data
      if (k === 1) {
        await host.keyboard.down('Space')
        await wait(() => window.ctrl.state.world.festival.data.crew[0].pour)
        assert.equal((await frame(guest)).data.crew[1].pour, false)
        await host.keyboard.up('Space')
        await tap(canvas.width / 2, canvas.height - 33)
        await wait(() => window.ctrl.state.world.festival.data.crew.slice(0, 2).every((a) => a.n > 0))
      } else if ([3, 5, 7].includes(k)) {
        const b = k === 7 ? d.boxes[0][0] : -1
        await host.keyboard.press(k === 7 ? 'Digit' + (b + 1) : 'Space')
        await wait(() => window.ctrl.state.world.festival.data.crew[0].n === 1)
        assert.equal((await frame(guest)).data.crew[1].n, 0)
        await tap(canvas.width * (b >= 0 ? (b + 0.5) / 3 : 0.5), canvas.height - 37)
        await wait(() => window.ctrl.state.world.festival.data.crew[1].n === 1)
        if (k === 7)
          assert.deepEqual(
            (await frame(host)).data.crew.slice(0, 2).map((a) => a.hits),
            [1, 1],
          )
      } else if ([16, 18, 20, 21].includes(k)) {
        // The host picks the order, the guest a different answer.
        // Test both replicated choices and the outcome the server assigns.
        const target = d.pattern[0],
          other = (target + 1) % 3
        const readyAt = { 16: 700, 18: 3550, 20: 2110, 21: 980 }[k]
        await Promise.all(
          people.map((p) => p.waitForFunction((t) => window.ctrl.state.world.festival.elapsed >= t, readyAt)),
        )
        await Promise.all([
          host.keyboard.press('Digit' + (target + 1)),
          tap(canvas.width * (0.19 + other * 0.31), canvas.height - 40),
        ])
        if (k === 16) {
          await wait(() => {
            const { crew, pattern } = window.ctrl.state.world.festival.data
            return crew[0].selected === pattern[0] && crew[1].misses === 1
          })
        } else {
          await wait(() => {
            const { crew } = window.ctrl.state.world.festival.data
            return crew[0].step === 1 && crew[1].step === 1
          })
          for (const p of people) {
            const [a, b] = (await frame(p)).data.crew
            assert.deepEqual([a.hits, b.misses, a.misses, b.hits], [1, 1, 0, 0])
          }
        }
      } else if (k === 17 || k === 19) {
        // The first study period shows the faces but accepts no card input.
        if (k === 19)
          await wait(() => {
            const f = window.ctrl.state.world.festival
            return f.data.crew.slice(0, 2).every((a) => f.elapsed >= a.next + 150)
          })
        await host.keyboard.press('Digit1')
        const i = k === 17 ? 2 : 1
        if (k === 17) await tap(canvas.width * 0.81, canvas.height - 41)
        else await tap(canvas.width * 0.5, canvas.height - Math.min(canvas.height * 0.515, 305) * 0.75 - 12)
        await wait(() => {
          const { crew, mode } = window.ctrl.state.world.festival.data
          return crew[0].selected === 0 && crew[1].selected === (mode === 1 ? 2 : 1)
        })
        const f = await frame(guest)
        assert.equal(f.data.crew[0].selected, 0)
        assert.equal(f.data.crew[1].selected, i)
      } else if (k === 61) {
        const { steady, fast } = await host.evaluate(async (seed) => {
          const { climbingRoute } = await import('/shared/festival/sports-rules.ts')
          return climbingRoute(seed, 0)
        }, d.seed)
        const loose = 3 - steady - fast
        await host.keyboard.press(['a', 's', 'd'][steady])
        await wait(() => window.ctrl.state.world.festival.data.players[0].height === 1)
        assert.equal((await frame(guest)).data.players[1].height, 0)
        await tap((canvas.width * (loose + 0.5)) / 3, canvas.height - 31)
        await wait(() => window.ctrl.state.world.festival.data.players[1].misses === 1)
        for (const p of people) {
          const [a, b] = (await frame(p)).data.players
          assert.deepEqual([a.height, b.height, a.feedback, b.feedback], [1, 0, 'steady', 'loose'])
        }
        await guest.waitForFunction(() => window.seen.SHAKE)
        const shake = await guest.evaluate(() => window.seen.SHAKE)
        await tap(shake.x, shake.y)
        await wait(() => window.ctrl.state.world.festival.data.players[1].feedback === 'shake')
        for (const p of people) {
          const [a, b] = (await frame(p)).data.players
          assert.deepEqual([a.height, b.height, a.feedback, b.stamina], [1, 0, 'steady', 100])
        }
      } else if (k === 63) {
        assert.deepEqual(Object.keys(d.riders), ['0', '1'])
        await host.keyboard.press('j')
        await tap(canvas.width - 74, canvas.height - 77)
        await wait(() =>
          Object.values(window.ctrl.state.world.festival.data.riders).every((p) => p.tricks > 0),
        )
        const f = await frame(guest)
        assert.equal(f.data.riders[0].move, 'kick')
        assert.equal(f.data.riders[1].move, 'pop')
      } else if (k === 51) {
        assert.equal(d.size, 2)
        assert.equal(d.players.filter(Boolean).length, 4)
        await host.keyboard.down('w')
        await host.waitForTimeout(500)
        await host.keyboard.up('w')
        await wait(() => window.ctrl.state.world.festival.elapsed > 1800)
        assert.deepEqual((await frame(guest)).data.crew, [0, 1])
      } else if (k === 52) {
        await guest.waitForFunction(() => window.seen['ROWING'])
        const b = await guest.evaluate(() => window.seen['ROWING'])
        await tap(b.x, b.y)
        await host.keyboard.press('Digit1')
        await wait(() => window.ctrl.state.world.festival.data.set === 0)
        const f = await frame(guest)
        assert.equal(f.data.players[0].plan, 'box')
        assert.equal(f.data.players[1].plan, 'row')
      } else if (k === 62) {
        await Promise.all(people.map((p) => p.keyboard.press('Digit2')))
        await wait(() => window.ctrl.state.world.festival.data.phase === 'turn')
        const f = await frame(guest)
        assert.equal(f.data.board.kind, 'Star Stack')
        assert.equal(f.data.turn, (await frame(host)).data.turn)
        await people[f.data.turn].keyboard.press('Digit3')
        await wait(() => window.ctrl.state.world.festival.data.plays.some((n) => n > 0))
      } else {
        assert.equal(d.crew.filter(Boolean).length, 2)
        await wait(() => window.ctrl.state.world.festival.elapsed >= 1500)
        await host.keyboard.down('d')
        // Touch really holds the pad and the action together. Releasing
        // the steering thumb first must keep the other finger loaded.
        const cdp = await guest.context().newCDPSession(guest)
        const move = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
        const x = canvas.x + 75,
          y = canvas.y + canvas.height - 78
        const steer = { id: 1, x: x - 39, y }
        const hold = { id: 2, x: canvas.x + canvas.width - 75, y }
        await move('touchStart', [{ id: 1, x, y }])
        await move('touchMove', [steer])
        await wait(() => {
          const [a, b] = window.ctrl.state.world.festival.data.crew
          return a.x > 1.2 && b.x < -1.2
        })
        await host.keyboard.up('d')
        if (k === 53 || k === 54) {
          await move('touchStart', [steer, hold])
          await wait(() => window.ctrl.state.world.festival.data.crew[1].press !== undefined)
          await move('touchEnd', [steer])
          await guest.waitForTimeout(130)
          assert.notEqual((await frame(host)).data.crew[1].press, undefined)
          await move('touchEnd', [hold])
          await wait(() => window.ctrl.state.world.festival.data.crew[1].press === undefined)
        } else await move('touchEnd', [])
        await cdp.detach()
        await guest.tap('.sportCamera')
        assert.notEqual(
          await host.locator('.sportCamera').getAttribute('data-view'),
          await guest.locator('.sportCamera').getAttribute('data-view'),
        )
      }
      await guest.waitForTimeout(385)
      await capture('')
      assert.deepEqual(errors, [])
      console.log(k, kinds[k], 'shared OK', Math.round((await frame(host)).elapsed))
    } catch (e) {
      console.log(
        'failed',
        k,
        errors,
        await host.innerText('body').then((s) => s.slice(0, 220)),
        await guest.innerText('body').then((s) => s.slice(0, 220)),
      )
      await capture('-failed')
      throw e
    } finally {
      await Promise.all(people.map((p) => p.close()))
    }
  }
} finally {
  await browser.close()
}
