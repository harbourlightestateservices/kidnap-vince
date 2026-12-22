// Run with the Vite dev game. Stage arrival, then use the actual shell
// controls for movement, shot releases, blocks and passes.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

process.env.BASE ||= 'http://127.0.0.1:4728/'
const sizes = (process.argv[2] || '1366x768,390x844').split(',')
const count = Number(process.argv[3] || 1)
const full = process.argv.includes('--full')
const idle = process.argv.includes('--idle')
const defend = process.argv.includes('--block')
const target = process.argv.includes('--target')
const pause = process.argv.includes('--pause')

async function arrive(p, n) {
  await p.evaluate(async (n) => {
    const t = window.practiceRoom.game.street,
      w = t.w
    const { place } = await import('/shared/city.ts')
    const { layout, controls } = await import('/src/festival/court-hud.ts')
    const { charge, dist, canSteal, canBlock } = await import('/shared/festival/court-rules.ts')
    delete w.hunt
    delete w.chase
    t.practice = true
    w.join = true
    w.people.forEach((a, i) => {
      Object.assign(a, { seat: i, stamp: 0, inside: false })
      if (i < n) t.s.players[i].online = true
    })
    const venue = place(51)
    Object.assign(w.van, { x: venue.x - 2, z: venue.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.convoy.start()
    t.step('road')
    t.syncSeats()
    t.s.sus = 0
    for (let i = 0; i < n; i++) {
      t.side.open(i)
      t.side.control(i, 'visit:counter')
      t.side.control(i, i ? 'visit:join:' + w.city.guests[0].session : n > 1 ? 'visit:invite' : 'visit:solo')
    }
    if (n > 1) t.side.control(0, 'visit:start')
    const guest = w.city.guests[0]
    const event = t.side.rounds.get(guest.session)
    if (event?.kind !== 'court') throw Error('Court check-in failed')
    const api = CanvasRenderingContext2D.prototype
    const fill = api.fillText
    window.teammateLabels = {}
    api.fillText = function (label, x, y, ...rest) {
      if (
        this.canvas.closest('#festival') &&
        ['Dominic', 'Brody', 'Cameron', 'Grant', 'Vince'].includes(label)
      )
        window.teammateLabels[label] = { x, y }
      return fill.call(this, label, x, y, ...rest)
    }
    window.readCourt = () => {
      const { data: d, elapsed: t } = event
      const me = d.players[0],
        other = d.players[d.ball.from]
      const rect = document.querySelector('#festival canvas')?.getBoundingClientRect()
      const view = rect
        ? layout({
            w: rect.width,
            h: rect.height,
            touch: document.querySelector('#fp').classList.contains('touch'),
          })
        : undefined
      return {
        t,
        me,
        ball: d.ball,
        score: d.score,
        play: d.play,
        by: d.by,
        at: d.at,
        winner: d.winner,
        size: d.crew.length,
        count: d.players.filter(Boolean).length,
        buttons: controls(d, me),
        view,
        result: guest.result,
        aim: charge(me),
        close: dist(me, other),
        steal: canSteal(d, me, t),
        block: canBlock(me, other, t),
        wind: other.held,
      }
    }
  }, n)
}

async function play({ p, snap: capture, touch }) {
  await arrive(p, count)
  await p.waitForSelector('#festival canvas')
  // A busy GPU can spend seconds reading a WebGL frame. Freeze only while
  // saving gallery shots so the file write cannot consume a possession.
  const snap = async (name) => {
    await p.evaluate(() => window.practiceRoom.setPaused(true))
    try {
      await capture(name)
    } finally {
      await p.evaluate(() => window.practiceRoom.setPaused(false))
    }
  }
  const read = () => p.evaluate(() => window.readCourt())
  const seek = (t) => p.waitForFunction((t) => window.readCourt().t >= t, t)
  const bounds = await p.locator('#festival canvas').boundingBox()
  const cdp = touch ? await p.context().newCDPSession(p) : undefined
  const contacts = new Map()
  const send = async (state, key, slot, id = 1, dx = 0, dy = 0) => {
    if (!touch) return state === 'up' ? p.keyboard.up(key) : p.keyboard.down(key)
    const action = (await read()).view[slot]
    if (state === 'up') contacts.delete(id)
    else contacts.set(id, { x: bounds.x + action.x + dx, y: bounds.y + action.y + dy, id })
    await cdp.send('Input.dispatchTouchEvent', {
      type: state === 'up' ? 'touchEnd' : state === 'move' ? 'touchMove' : 'touchStart',
      touchPoints: [...contacts.values()],
    })
  }
  const press = async (key, slot) => {
    await send('down', key, slot)
    await send('up', key, slot)
  }
  const shoot = async () => {
    await send('down', 'Space', 'main')
    await p.waitForFunction(() => window.readCourt().me.held >= 0, null, { timeout: 1200 })
    const { me, aim } = await read()
    await seek(me.held + aim - 28)
    await send('up', 'Space', 'main')
    const { ball } = await read()
    assert.equal(ball.kind, 'shot')
    return ball
  }
  const start = await read()
  assert.equal(start.size, count)
  assert.equal(start.count, count * 2)
  assert.equal(start.ball.from, 0)
  await seek(-2150)
  await snap('intro-' + count)
  await seek(580)
  await snap('setup-' + count)
  if (idle) {
    await p.waitForFunction(() => window.readCourt().score[1] > 0, null, { timeout: 55000 })
    await snap('rivals-score')
    await p.waitForFunction(() => window.readCourt().result, null, { timeout: 112000 })
    const { result, winner } = await read()
    assert.equal(winner, 1)
    assert(result.rows.every((row) => row.score < 60 && !row.perfect))
    assert(!result.benefit.includes('$'))
    await p.waitForTimeout(300)
    await snap('loss')
    console.log('Loss', result)
    if (cdp) await cdp.detach()
    return
  }
  if (pause) {
    await send('down', 'Space', 'main')
    await p.waitForFunction(() => window.readCourt().me.held >= 0)
    await p.click('#festival [data-act=settings]')
    await p.waitForSelector('.settings')
    if (touch) {
      // The browser cancels the active touch when another surface takes over.
      // A normal release here creates a click on the modal's backdrop.
      contacts.clear()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    } else await send('up', 'Space', 'main')
    const before = await read()
    await p.waitForTimeout(670)
    const after = await read()
    assert.equal(after.t, before.t)
    assert.deepEqual(after.score, before.score)
    await p.click('.settings [data-act=close]')
    await p.waitForFunction(() => window.readCourt().me.held < 0)
    assert.equal((await read()).me.shots, 0)
  }
  if (count > 1) {
    const to = count > 2 ? 2 : 1
    if (target) {
      if (touch) {
        const label = await p.evaluate((name) => window.teammateLabels[name], to === 2 ? 'Brody' : 'Dominic')
        assert(label)
        await p.touchscreen.tap(bounds.x + label.x, bounds.y + label.y)
      } else await p.keyboard.press('Digit' + (to + 1))
    } else await press('KeyE', 'side')
    const b = (await read()).ball
    assert.equal(b.kind, 'pass')
    if (target) assert.equal(b.to, to)
    await seek(b.at + b.ms + 190)
    await snap('teammate-' + count)
    assert.equal((await read()).me.passes, 1)
    await press('Space', 'main')
    assert((await read()).me.call > 0)
  } else {
    const first = await shoot()
    await seek(first.at + 455)
    await snap('flight')
    await seek(first.at + first.ms + 132)
    await snap('bucket')
    assert.deepEqual((await read()).score, [3, 0])
    await p.waitForFunction(() => window.readCourt().ball.from === 6)
    await p.waitForTimeout(230)
    await snap('defend')
    await send('down', 'KeyW', 'stick', 2, 0, -46)
    if (defend) {
      await p.waitForFunction(
        () => {
          const { wind, t, block } = window.readCourt()
          return wind >= 0 && t - wind > 378 && block
        },
        null,
        { timeout: 6600 },
      )
      await press('Space', 'main')
      await p.waitForFunction(() => window.readCourt().me.blocks > 0, null, { timeout: 1800 })
      await snap('block')
      await send('up', 'KeyW', 'stick', 2)
      await p.waitForFunction(() => window.readCourt().play === 'board', null, { timeout: 4100 })
      await snap('rebound')
      if (cdp) await cdp.detach()
      return
    }
    await p.waitForFunction(() => window.readCourt().steal, null, { timeout: 3600 })
    await press('KeyE', 'side')
    await send('up', 'KeyW', 'stick', 2)
    await p.waitForFunction(() => window.readCourt().me.steals > 0, null, { timeout: 2200 })
    await snap('steal')
    let s = await read()
    await seek(s.me.ready + 50)
    await send('down', 'KeyD', 'stick', 2, 46, 0)
    await press('KeyQ', 'side')
    await send('up', 'KeyD', 'stick', 2)
    await p.waitForTimeout(350)
    s = await read()
    assert.equal(s.me.move, 'cross')
    await snap('cross')
    const second = await shoot()
    await seek(second.at + second.ms + 201)
    assert((await read()).score[0] >= 5)
    if (full) {
      while (!(s = await read()).result && s.winner < 0 && s.t < 90000) {
        if (s.ball.kind === 'held' && s.ball.from === 0) {
          if (s.me.ready > s.t) {
            await p.waitForTimeout(115)
            continue
          }
          await press('KeyQ', 'side')
          await p.waitForTimeout(380)
          const b = await shoot()
          await seek(b.at + b.ms + 118)
        } else if (s.ball.kind === 'held' && s.ball.from === 6 && s.me.ready < s.t) {
          if (s.steal) await press('KeyE', 'side')
          else if (s.wind >= 0 && s.block && s.t - s.wind > 386) await press('Space', 'main')
          else if (s.close > 1.51) {
            await send('down', 'KeyW', 'stick', 2, 0, -46)
            await p.waitForTimeout(185)
            await send('up', 'KeyW', 'stick', 2)
          }
          await p.waitForTimeout(55)
        } else await p.waitForTimeout(158)
      }
      await snap('winner')
      await p.waitForFunction(() => window.readCourt().result)
      const { result } = await read()
      assert(result.rows[0].score >= 60)
      assert(result.benefit.includes('$'))
      await p.waitForTimeout(300)
      await snap('reward')
      console.log('Reward', result)
    }
  }
  if (cdp) await cdp.detach()
}

const browser = await launch()
try {
  for (const size of sizes) {
    const room = await solo(browser, size, { name: 'court', seed: 114 })
    try {
      await play(room)
      console.log(size, count + 'v' + count, 'passed')
    } catch (error) {
      console.log(room.errors, await room.p.evaluate(() => window.readCourt?.()))
      await room.snap('failed-' + count)
      throw error
    } finally {
      await room.finish()
    }
  }
} finally {
  await browser.close()
}
