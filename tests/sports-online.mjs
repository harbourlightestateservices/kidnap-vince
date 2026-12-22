// Run against a loopback dev server with GAME_TEST=1 and GAME_SPEED=1.
// The dev scenario puts both people in a venue. Every input after that
// travels through the browser controls and two real private room sockets.
import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await launch()
const root = new URL(process.env.BASE || 'http://127.0.0.1:4731/')
const kinds = { 51: 'court', 52: 'workout', 55: 'alpine', 56: 'alpine', 62: 'tabletop', 63: 'skate' }
const dir = '.tmp/team-sports'
await mkdir(dir, { recursive: true })
const taps = (p, guest) => async (sel) => (guest ? p.tap(sel) : p.click(sel))
try {
  for (const k of (process.argv[2] || '51,52,55,56,62,63').split(',').map(Number)) {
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
      if (k === 63) {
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
        await guest.keyboard.down('a')
        await wait(() => {
          const [a, b] = window.ctrl.state.world.festival.data.crew
          return a.x > 1.2 && b.x < -1.2
        })
        await host.keyboard.up('d')
        await guest.keyboard.up('a')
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
