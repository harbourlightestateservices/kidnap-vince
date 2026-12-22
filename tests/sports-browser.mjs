// Run against the local Vite game. Use SPORTS_FULL=1 for end-to-end rounds.
// node tests/sports-browser.mjs 1366x768,390x844 61
import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const sizes = (process.argv[2] || '1366x768,390x844').split(',')
const stops = (process.argv[3] || '61').split(',').map(Number)
const full = process.env.SPORTS_FULL === '1'
const gallery = process.env.SPORTS_GALLERY === '1'

// Set up the arrival only. The view, clock, input dispatch, room state and
// award path below all come from the game.
async function arrive(p, id) {
  return p.evaluate(async (k) => {
    const t = window.practiceRoom.game.street,
      w = t.w
    const { place } = await import('/shared/city.ts')
    const { stateFor } = await import('/server/festival/index.ts')
    const rules = await import('/shared/festival/sports-rules.ts')
    t.side.leave(0, true)
    delete w.hunt
    delete w.chase
    w.join = true
    w.people.forEach((a, i) => Object.assign(a, { seat: i, stamp: 0, inside: false }))
    const venue = place(k)
    Object.assign(w.van, { x: venue.x - 2, z: venue.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.convoy.start()
    t.step('road')
    t.syncSeats()
    t.s.sus = 0
    t.side.open(0)
    t.side.control(0, 'visit:counter')
    t.side.control(0, 'visit:solo')
    const guest = w.city.guests?.[0]
    const event = t.side.rounds.get(guest?.session)
    if (!event) return { id: guest?.place }
    const d = event.data,
      player = d.players[0],
      seed = d.seed
    window.readSport = () => {
      const row = rules.climbingRoute(seed, player.height)
      return {
        p: player,
        t: event.elapsed,
        result: guest.result,
        row,
        phase: rules.catchPhase(row, event.elapsed),
      }
    }
    window.introText = new Set()
    const api = CanvasRenderingContext2D.prototype
    window.originalText ??= api.fillText
    api.fillText = function (label, ...args) {
      if (event.elapsed < 0 && this.canvas.closest('#festival')) window.introText.add(label)
      return window.originalText.call(this, label, ...args)
    }
    const view = (i) => stateFor(t.s, t.s.players[i].id, t).world?.festival?.kind
    return { id: guest.place, own: view(0), other: view(1), mask: d.mask, game: d.stop }
  }, id)
}

async function play({ p, touch }, id) {
  const start = await arrive(p, id)
  assert.deepEqual(start, { id, own: 'sports', other: undefined, mask: 1, game: id })
  const save = (label) =>
    gallery
      ? p.screenshot({
          path: '.tmp/first/sports-' + id + (label ? '-' + label : '') + (touch ? '-phone' : '') + '.jpg',
          quality: 95,
        })
      : Promise.resolve()
  const read = () => p.evaluate(() => window.readSport())
  const seek = (t) => p.waitForFunction((t) => window.readSport().t >= t, t, { timeout: 15000 })
  await p.waitForSelector('#festival canvas')
  await seek(-1450)
  const intro = await p.evaluate(() => [...window.introText])
  assert(
    !intro.some((x) => /Rep 0 complete|TOO STRONG|SHORT/.test(x)),
    'Countdown scored an action before GO',
  )
  await seek(500)
  const b = await p.locator('#festival canvas').boundingBox()
  const cdp = touch ? await p.context().newCDPSession(p) : null
  const { width: w, height: h } = b
  const tap = (x, y) => p.touchscreen.tap(b.x + x, b.y + y)
  const press = async (key, x, y) => (touch ? tap(x, y) : p.keyboard.press(key))
  const lane = (keys, n) => press(keys[n], (w * (n + 0.5)) / 3, h - 31)
  await save()
  const first = await read()
  if (id === 61) {
    const keys = ['KeyA', 'KeyS', 'KeyD']
    await lane(keys, first.row.steady)
    await p.waitForTimeout(308)
    await save('reach')
    const next = await read()
    assert.equal(next.p.height, 1)
    await p.waitForFunction(() => {
      const { p, t, phase } = window.readSport()
      return t > p.wait + 62 && phase > 0.39 && phase < 0.51
    })
    await lane(keys, next.row.fast)
    await p.waitForTimeout(184)
    assert.equal((await read()).p.height, 3)
    while (full) {
      const { p: state, t } = await read()
      if (state.height >= 48 || t > 52400) break
      await seek(state.wait + 113)
      const { row, phase } = await read()
      await lane(keys, phase > 0.35 && phase < 0.53 ? row.fast : row.steady)
      await p.waitForTimeout(230)
    }
  }
  if (full) {
    await p.waitForFunction(() => window.readSport().result, null, { timeout: 12000 })
    const { result } = await read()
    await p.waitForTimeout(412)
    await save('result')
    assert(result.rows[0].score >= 60)
    assert.equal(result.best, result.rows[0].score)
    assert(result.benefit.includes('$'))
    console.log('Reward', id, result)
  }
  await p.evaluate(() => window.practiceRoom.game.street.side.leave(0, true))
  await p.waitForSelector('#festival', { state: 'detached' })
  if (cdp) await cdp.detach()
}

const browser = await launch()
try {
  for (const size of sizes) {
    const room = await solo(browser, size, { name: gallery ? 'first' : 'sports-run', seed: 114 })
    try {
      for (const id of stops) {
        await play(room, id)
        console.log(size, id, 'passed')
      }
    } catch (error) {
      console.error(await room.p.evaluate(() => window.readSport?.()), room.errors)
      await room.snap('sports-failed')
      throw error
    } finally {
      await room.finish()
    }
  }
} finally {
  await browser.close()
}
