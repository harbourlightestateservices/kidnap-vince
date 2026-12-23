// Run against the local Vite game. Use SPORTS_FULL=1 for end-to-end rounds.
// SPORTS_CLIMB=1 exercises the ledges, shake-out and rope recovery too.
// node tests/sports-browser.mjs 1366x768,390x844 61
import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const sizes = (process.argv[2] || '1366x768,390x844').split(',')
const stops = (process.argv[3] || '61').split(',').map(Number)
const full = process.env.SPORTS_FULL === '1'
const gallery = process.env.SPORTS_GALLERY === '1'
const climbing = process.env.SPORTS_CLIMB === '1'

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
        cost: rules.jumpCost(player, row),
      }
    }
    window.introText = new Set()
    const api = CanvasRenderingContext2D.prototype
    window.originalText ??= api.fillText
    api.fillText = function (label, ...args) {
      if (event.elapsed < 0 && this.canvas.closest('#festival')) window.introText.add(label)
      if (label === 'SHAKE' && this.canvas.closest('#festival')) window.shake = { x: args[0], y: args[1] }
      if (label === 'Clip' && this.canvas.closest('#festival')) {
        const { a, d, e, f } = this.getTransform()
        window.bolt = { x: e / a, y: f / d }
      }
      return window.originalText.call(this, label, ...args)
    }
    const view = (i) => stateFor(t.s, t.s.players[i].id, t).world?.festival?.kind
    return { id: guest.place, own: view(0), other: view(1), mask: d.mask, game: d.stop }
  }, id)
}

async function play({ p, touch, snap }, id) {
  const start = await arrive(p, id)
  assert.deepEqual(start, { id, own: 'sports', other: undefined, mask: 1, game: id })
  const save = (label) =>
    climbing && gallery
      ? snap('climb-' + (label || 'ready'))
      : gallery
        ? p.screenshot({
            path: '.tmp/first/sports-' + id + (label ? '-' + label : '') + (touch ? '-phone' : '') + '.jpg',
            quality: 95,
          })
        : Promise.resolve()
  const read = () => p.evaluate(() => window.readSport())
  const seek = (t) => p.waitForFunction((t) => window.readSport().t >= t, t, { timeout: 15000 })
  await p.waitForSelector('#festival canvas')
  await seek(-1450)
  if (climbing) await save('how')
  const intro = await p.evaluate(() => [...window.introText])
  if (id === 61)
    assert(!intro.some((x) => /^(GO!|Tap GRIP|Use A, S, D)/.test(x)), 'Route open during countdown')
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
    if (climbing) {
      const ready = async () => seek((await read()).p.wait + 140)
      const acted = () => p.waitForTimeout(210)
      const grip = async () => {
        await ready()
        await lane(keys, (await read()).row.steady)
        await acted()
      }
      await ready()
      // Change only this temporary browser context. The dispatch and the
      // canvas must both follow the current keyboard binding immediately.
      if (!touch)
        await p.evaluate(async () => {
          const entry = performance
            .getEntriesByType('resource')
            .find((a) => a.name.includes('/src/bindings.ts'))
          const { keys } = await import(entry.name)
          keys.rebind('KeyE', 'KeyR')
        })
      await p.waitForFunction(() => !!window.shake)
      const button = await p.evaluate(() => window.shake)
      assert.ok(button, 'Stamina control missing after a jump')
      await save('jump')
      await press('KeyR', button.x, button.y)
      await acted()
      assert.equal((await read()).p.feedback, 'shake')
      await save('shake')
      await grip()
      await grip()
      await ready()
      await save('fork')
      const before = await read()
      assert.equal(before.p.height, 5)
      assert.ok(before.row.clip >= 0)
      if (touch && h >= 392) {
        const bolt = await p.evaluate(() => window.bolt)
        assert.ok(bolt, 'Missing clip ledge on the wall')
        await tap(bolt.x, bolt.y)
      } else await lane(keys, before.row.clip)
      await acted()
      assert.equal((await read()).p.clipped, true)
      await grip()
      const loose = async () => {
        await ready()
        const { row } = await read()
        assert.equal(row.clip, -1)
        await lane(keys, 3 - row.steady - row.fast)
        await acted()
      }
      await loose()
      assert.equal((await read()).p.fall, 'clipped')
      await loose()
      assert.equal((await read()).p.fall, 'sliding')
      await press('KeyR', w / 2, h - 31)
      await acted()
      assert.equal((await read()).p.fall, 'caught')
      await save('braced')
      await loose()
      await save('catch')
      await ready()
      assert.equal((await read()).p.height, 6)
      assert.equal((await read()).p.fall, 'dropped')
      if (!full) {
        await save('recovered')
        for (let i = 0; i < 16; i++) {
          const { p: me, row, cost } = await read()
          if (me.stamina < cost) break
          await p.waitForFunction(() => {
            const { phase } = window.readSport()
            return phase > 0.38 && phase < 0.49
          })
          await lane(keys, row.fast)
          await acted()
          await ready()
        }
        const tired = await read()
        assert(tired.p.stamina < tired.cost)
        await save('tired')
        await lane(keys, tired.row.fast)
        await acted()
        assert.equal((await read()).p.feedback, 'spent')
        await press('KeyR', w / 2, h - 31)
        await acted()
        assert.equal((await read()).p.fall, 'caught')
        await ready()
        await press('KeyR', button.x, button.y)
        await acted()
        assert((await read()).p.stamina > tired.p.stamina)
      }
    }
    while (full) {
      const { p: state, t } = await read()
      if (state.height >= 48 || t > 52400) break
      await seek(state.wait + 113)
      const { row, phase, p: me, cost } = await read()
      const jump = phase > 0.38 && phase < 0.53 && me.stamina >= cost
      await lane(keys, row.clip >= 0 && me.stamina < 40 ? row.clip : jump ? row.fast : row.steady)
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
    const room = await solo(browser, size, {
      name: climbing ? 'climbing' : gallery ? 'first' : 'sports-run',
      seed: 114,
    })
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
