// Local dev room. Set TABLETOP_FULL=1 to play each game through to the
// city rewards screen. Only the visit is staged. Every choice is a real
// mouse, keyboard or touch event sent through the shell.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const full = process.env.TABLETOP_FULL === '1'
const sizes = (process.argv[2] || '1366x768,390x844').split(',')
const games = (process.argv[3] || '0,1,2,3').split(',').map(Number)

async function arrive(p) {
  await p.evaluate(async () => {
    const t = window.practiceRoom.game.street,
      w = t.w
    const { place } = await import('/shared/city.ts')
    const { stateFor } = await import('/server/festival/index.ts')
    const { gain, gaps, touching, distance } = await import('/shared/festival/tabletop-rules.ts')
    const addr = performance
      .getEntriesByType('resource')
      .findLast((a) => a.name.includes('/src/festival/tabletop-room.ts'))
    const { Table } = await import(addr?.name ?? '/src/festival/tabletop-room.ts')
    // Read where Three actually projected each target. Never drive the
    // commands directly or inspect a hidden tile to plan a move.
    window.playTable = { spots: [], memory: new Map() }
    if (!Table.prototype.originalSpot) {
      const spot = (Table.prototype.originalSpot = Table.prototype.spot)
      const render = Table.prototype.render
      const fit = Table.prototype.fit
      Table.prototype.fit = function (f, ...args) {
        window.playTable.spots = []
        return fit.call(this, f, ...args)
      }
      Table.prototype.spot = function (...args) {
        const hit = spot.call(this, ...args)
        window.playTable.spots.push(hit)
        return hit
      }
      Table.prototype.render = function (f) {
        const play = window.playTable,
          d = f.event.data
        Object.assign(play, { phase: d.phase, turn: d.turn, serial: d.serial, time: f.time, me: f.me, d })
        if (d.board?.kind === 'Match Catch') {
          d.board.faces.forEach((face, k) => {
            if (face >= 0) play.memory.set(k, face)
          })
        }
        return render.call(this, f)
      }
    }
    t.side.leave(0, true)
    delete w.hunt
    delete w.chase
    w.join = true
    w.people.forEach((a, i) => Object.assign(a, { seat: i, stamp: 0, inside: false }))
    const venue = place(62)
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
    if (!event || event.kind !== 'tabletop') throw Error('Missing lounge')
    if (stateFor(t.s, t.s.players[1].id, t).world.festival) throw Error('Board leaked to street')
    window.readTable = () => {
      const { d, spots, memory, me, time, serial } = window.playTable
      const b = d?.board
      const rate = (k) => {
        if (!b) return 0
        switch (b.kind) {
          case 'Pearl Cove':
            return (
              b.pearls[k] +
              Math.max(0, ...b.pearls.map((n, i) => (distance(b.size, i, k) === 1 ? n : 0))) * 0.41
            )
          case 'Star Stack':
            return gain(b, k, me).points - 0.053 * Math.abs(k - 2)
          case 'Lantern Lane':
            return touching(b, k).reduce((n, lot) => n + ({ 1: 4, 2: -1 }[gaps(b, lot)] ?? 0), 0)
          case 'Match Catch':
            if (!memory.has(k)) return 1
            if (b.first >= 0) return memory.get(k) === memory.get(b.first) ? 3 : 0
            return spots.some((s) => s.k !== k && memory.get(k) === memory.get(s.k)) ? 3 : 0
        }
      }
      const best = [...spots].sort((a, b) => rate(b.k) - rate(a.k))[0]
      return {
        spots,
        time,
        serial,
        best,
        kind: b?.kind,
        points: d?.points,
        phase: d?.phase,
        turn: d?.turn,
        result: guest.result,
        elapsed: event.elapsed,
        me,
        from: b?.pawns?.[me],
        size: b?.size,
        clear: d?.clear,
        gold: d?.gold,
      }
    }
  })
}

async function play(room, id) {
  const { p, snap, touch } = room
  const read = () => p.evaluate(() => window.readTable())
  await arrive(p)
  await p.waitForSelector('#festival canvas')
  await p.waitForFunction(() => window.readTable().phase === 'vote' && window.readTable().time > 590)
  const b = await p.locator('#festival canvas').boundingBox()
  const press = async ({ x, y }) => {
    assert(x > 0 && x < b.width && y > 0 && y < b.height, 'Play target outside the screen')
    if (touch) await p.touchscreen.tap(x + b.x, y + b.y)
    else await p.mouse.click(x + b.x, y + b.y)
  }
  if (id === games[0]) await snap('shelf')
  const pick = (await read()).spots.find((s) => s.k === id)
  const nav = p.getByRole('group', { name: 'Board game moves' })
  const checkButtons = async () => {
    const buttons = await nav.getByRole('button').all()
    assert.equal(buttons.length, 3)
    for (const button of buttons) {
      const r = await button.boundingBox()
      assert(r.width >= 44 && r.height >= 44, 'Move control too small')
      assert(r.x >= b.x && r.y >= b.y && r.x + r.width <= b.x + b.width && r.y + r.height <= b.y + b.height)
      assert(await button.evaluate((button) => {
        const { x, y, width, height } = button.getBoundingClientRect()
        return button.contains(document.elementFromPoint(x + width / 2, y + height / 2))
      }), 'Blocked move control')
    }
  }
  await checkButtons()
  if (id === 3 && !full) {
    if (touch) await nav.getByRole('button', { name: 'Previous legal move' }).tap()
    else await p.keyboard.press('q')
    const start = nav.getByRole('button', { name: 'Play Match Catch' })
    await start.waitFor()
    assert.equal((await read()).phase, 'vote')
    if (touch) await start.tap()
    else await p.keyboard.press('Enter')
  } else if (!touch && id === 1) await p.keyboard.press('Digit2')
  else await press(pick)
  await p.waitForFunction(() => window.readTable().phase === 'turn')
  let state = await read()
  assert.equal(state.kind, ['Pearl Cove', 'Star Stack', 'Lantern Lane', 'Match Catch'][id])
  const name = state.kind.toLowerCase().replace(' ', '-')
  await snap(name)
  if (id === 1 && !full) {
    const point = (spot) => ({ x: b.x + spot.x, y: b.y + spot.y })
    const cdp = touch ? await p.context().newCDPSession(p) : undefined
    const drag = async (type, spot) => {
      if (cdp) return cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: spot ? [{ ...point(spot), id: 1 }] : [],
      })
      if (spot) await p.mouse.move(point(spot).x, point(spot).y)
      if (type === 'touchStart') await p.mouse.down()
      if (type === 'touchEnd') await p.mouse.up()
    }
    const heard = (word) => p.waitForFunction((s) =>
      document.querySelector('[data-board-status]')?.textContent.includes(s), word, { timeout: 2500 })
    await drag('touchStart', state.spots[0])
    await heard('Column 1')
    await drag('touchMove', state.spots[3])
    await heard('Column 4')
    await snap('star-stack-drag')
    await drag('touchMove', { x: 7, y: 6 })
    await heard('cancel')
    await drag('touchEnd')
    await cdp?.detach()
    await heard('Your move')
    assert.equal((await read()).serial, state.serial, 'Sliding off played a chip')
  }
  for (let i = 0; i < (full ? 70 : 2); i++) {
    await p.waitForFunction(
      () => {
        const s = window.readTable()
        return s.result || (s.phase === 'turn' && s.turn === s.me && s.best)
      },
      undefined,
      { timeout: 18000 },
    )
    state = await read()
    if (state.result) break
    if (i === 4) await snap(name + '-play')
    if (i === 1 && !full) {
      await checkButtons()
      const preview = nav.getByRole('button', { name: /^(Play|Flip) / })
      if (touch) await nav.getByRole('button', { name: 'Next legal move' }).tap()
      else if (id === 2) {
        await nav.getByRole('button', { name: 'Previous legal move' }).focus()
        await p.keyboard.press('Enter')
      } else if (id === 1) {
        // Keep the remap in this page only. A new session starts with defaults.
        await p.evaluate(async () => {
          const url = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/bindings.ts'))
          const { keys } = await import(url?.name ?? '/src/bindings.ts')
          keys.rebind('KeyE', 'KeyL')
          window.resetTableKey = () => keys.rebind('KeyE', 'KeyE')
        })
        await p.keyboard.press('l')
      } else await p.keyboard.press('e')
      await preview.waitFor()
      const before = await read()
      assert.equal(before.serial, state.serial, 'Browsing spent the move')
      const said = await p.locator('#festival [data-board-status]').textContent()
      assert(said.length > 8)
      if (id === 3) assert.match(said, /Row.*Tile/i)
      if (!touch && id === 1) {
        assert.match(said, /Q.*L to browse/)
        assert.equal(await nav.getByRole('button', { name: 'Next legal move' }).getAttribute('aria-keyshortcuts'), 'L')
      }
      if (!touch && id === 2) {
        const last = [...state.spots].sort((a, b) => a.y - b.y || a.x - b.x).at(-1).k
        const location = await p.evaluate(async (k) => {
          const { guideMove } = await import('/src/festival/tabletop-guide.ts')
          return guideMove(window.playTable.d, k)?.location
        }, last)
        assert(said.includes(location), 'Keyboard activation did not browse backwards')
      }
      await snap(name + '-preview')
      if (touch) await preview.tap()
      else {
        if (id === 2) await preview.focus()
        await p.keyboard.press('Enter')
        if (id === 1) await p.evaluate(() => window.resetTableKey())
      }
    } else if (!touch && id === 0 && i === 0) {
      const key = new Map([
        [1, 'ArrowRight'],
        [-1, 'ArrowLeft'],
        [state.size, 'ArrowDown'],
        [-state.size, 'ArrowUp'],
      ]).get(state.best.k - state.from)
      assert(key)
      await p.keyboard.press(key)
    } else if (!touch && id === 1 && i === 0) await p.keyboard.press('Digit' + (state.best.k + 1))
    else await press(state.best)
    await p.waitForFunction(
      (serial) => {
        const s = window.readTable()
        return s.serial !== serial || s.phase !== 'turn' || s.result
      },
      state.serial,
      { timeout: 3800 },
    )
    if (i === 0) {
      await p.waitForTimeout(204)
      if (id === 3) {
        const status = await p.locator('#festival [data-board-status]').textContent()
        const index = state.best.k
        const where = 'row ' + (1 + Math.floor(index / 4)) + ', column ' + (1 + (index % 4))
        assert(status.includes(where), 'Missing the public position of the first picture')
      }
      await snap(name + '-first')
    }
  }
  if (full) {
    await p.waitForFunction(() => window.readTable().result)
    state = await read()
    const { rows, best, benefit } = state.result
    assert.equal(rows.length, 1)
    assert(rows[0].detail.includes(state.kind))
    const previous = room.venueBest ?? 0
    assert.equal(best, Math.max(previous, rows[0].score))
    room.venueBest = best
    assert.equal(rows[0].score >= 60, state.points[state.me] >= state.clear)
    assert.equal(rows[0].score >= 90, state.points[state.me] >= state.gold)
    if ((best >= 60 && previous < 60) || (best >= 90 && previous < 90)) assert(benefit.includes('$'))
    else assert(!benefit.includes('$'), 'Repeat clear paid again')
    await p.waitForTimeout(390)
    await snap(name + '-result')
    console.log(state.kind, state.points, rows[0].score, benefit)
  }
  await p.evaluate(() => window.practiceRoom.game.street.side.leave(0, true))
  await p.waitForSelector('#festival', { state: 'detached' })
}
const browser = await launch()
try {
  for (const size of sizes) {
    const room = await solo(browser, size, { name: 'tabletop', seed: 114 })
    try {
      for (const id of games) {
        await play(room, id)
        console.log(size, id, 'passed')
      }
    } catch (error) {
      console.error(await room.p.evaluate(() => window.readTable?.()), room.errors)
      await room.snap('tabletop-fail')
      throw error
    } finally {
      await room.finish()
    }
  }
} finally {
  await browser.close()
}
