import { describe, expect, it } from 'vitest'
import { Group, Vector3 } from 'three'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { angle, eye, station, stopX, type Input } from '../shared/sim'
import {
  bullPush,
  laserTrace,
  tagDrone,
  axeCount,
  axePitch,
  axePreview,
  targetZ,
  throwZ,
  targetHeight,
  voyage,
  sailingMs,
  activityAction,
} from '../shared/activities'
import { tossFrame, castFrame, castPoint, castPitch, castLaunchMs } from '../src/activityMotion'
import { showAxes } from '../src/axes'
import { school, fishRun, rodBearing } from '../shared/charter'

function play(stop: number, count = 6, seed = 19) {
  const game = new Game(seed)
  for (const name of names) {
    game.join(name, name)
    game.input(name, { type: 'ready' })
  }
  game.input(names[0], { type: 'option', value: 'quick' })
  game.input(names[0], { type: 'start' })
  game.now = 1200
  const { s } = game,
    street = game.street!,
    w = street.w,
    outing = street.outing
  s.sus = 0
  w.stop = w.trip = stop
  s.players.slice(count).forEach((q) => (q.caught = 'Earlier stop'))
  outing.arrive()
  for (let i = 0; i < count; i++) {
    const point = station(w, i)
    Object.assign(w.people[i], point, {
      x: point.x + (i % 2 ? 1.1 : -1.1),
      z: point.z - 1.89,
      seat: -1,
      yaw: Math.PI,
    })
    outing.use(i, 'order')
  }
  outing.after()
  const seq = [0, 0, 0, 0, 0, 0]
  function input(values: Partial<Input>, i = 0) {
    const p = w.people[i]
    street.control(s.players[i], {
      type: 'control',
      value: { seq: ++seq[i], go: 0, steer: 0, yaw: p.yaw, pitch: p.pitch, ...values },
    })
  }
  function run(ms: number, control?: () => Partial<Input>) {
    for (let n = 0; n < ms && w.step === 'activity'; n += 50) {
      if (control) input(control())
      game.advance(game.now + 50)
    }
  }
  return { game, street, w, s, p: w.people[0], me: s.players[0], input, run }
}

describe('Timber Lanes', () => {
  it('keeps the axe when the thrower accidentally looks behind the lane', () => {
    const { input, p, run, me } = play(4, 1)
    input({ use: 'throw', yaw: 0, pitch: 0 })
    expect(p.tries).toBe(0)
    expect(p.throws).toBeUndefined()
    input({ use: 'throw', yaw: Math.PI, pitch: axePitch(1.65) })
    run(950)
    expect(me.score).toBe(10)
  })

  it('lets the stand-in settle its throw instead of spending a late player’s axe on takeover', () => {
    const { input, p, run, game, s } = play(4, 2)
    s.skill = 1
    run(9000)
    input({ yaw: 0, pitch: -0.8 })
    game.drop(names[0])
    run(300)
    expect(p.tries).toBe(0)
    run(1400)
    expect(p.tries).toBe(1)
    expect(p.throws![0].points).toBeGreaterThan(0)
  })

  it('keeps stance inside a single lane and lets a novice shorten the arc by stepping up', () => {
    const { p, w, run, input, me } = play(4, 1)
    const lane = station(w, 0).x
    const normal = axePreview(p, lane, 0)
    run(2600, () => ({ go: 1, steer: 1 }))
    expect(p.x).toBeLessThan(lane - 0.25)
    expect(p.x).toBeGreaterThanOrEqual(lane - 0.48)
    expect(p.z).toBeGreaterThan(throwZ + 1)
    expect(p.z).toBeLessThanOrEqual(-16.23)
    run(550, () => ({}))
    const yaw = Math.atan2(lane - p.x, p.z - targetZ)
    const pitch = axePitch(1.65, Math.hypot(lane - p.x, targetZ - p.z))
    const shot = axePreview({ ...p, yaw, pitch }, lane, 3.15)
    expect(shot.flight).toBeLessThan(normal.flight - 0.07)
    input({ use: 'throw', yaw, pitch })
    run(1000)
    expect(me.score).toBe(10)
    run(3500, () => ({ go: -1, steer: -1 }))
    expect(p.z).toBeLessThan(throwZ - 0.5)
    expect(p.z).toBeGreaterThan(-20)
    expect(p.x).toBeGreaterThan(lane + 0.25)
    expect(p.x).toBeLessThanOrEqual(lane + 0.48)
  })

  it('carries the release velocity into the flight and holds its origin when the thrower moves', () => {
    const { p, w, game, input, run } = play(4, 1)
    const lane = station(w, 0).x
    run(500)
    run(200, () => ({ steer: -1, go: 0.7 }))
    const t = (game.now - w.goal) / 1000
    const still = axePreview({ ...p, axeStep: undefined }, lane, t)
    const shot = axePreview(p, lane, t)
    expect(shot.flight).toBeLessThan(still.flight)
    expect(shot.dx).toBeGreaterThan(still.dx + 0.16)
    input({ use: 'throw' })
    expect(p.throws?.[0]).toMatchObject(shot)
    const target = new Group()
    target.position.set(lane, 1.65, targetZ)
    showAxes(target, p, t + 0.28)
    const mark = target.children[0].getWorldPosition(new Vector3())
    run(400, () => ({ steer: 1, go: -1 }))
    showAxes(target, p, t + 0.28)
    expect(target.children[0].getWorldPosition(new Vector3()).distanceTo(mark)).toBeLessThan(1e-6)
  })

  it('drops a wide throw off the backing without awarding points or moving with the target', () => {
    const { p, input, run, me } = play(4, 1)
    const target = new Group()
    target.position.set(p.x, 1.65, targetZ)
    input({ yaw: Math.PI, pitch: axePitch(2.88), use: 'throw' })
    const hit = p.throws![0]
    run(1200)
    expect(me.score).toBe(0)
    showAxes(target, p, hit.landing + 0.21)
    const blade = target.children[0]
    expect(blade.visible).toBe(true)
    const a = blade.getWorldPosition(new Vector3())
    expect(a.z).toBeLessThan(targetZ)
    showAxes(target, p, hit.landing + 0.42)
    expect(blade.getWorldPosition(new Vector3()).y).toBeLessThan(a.y - 0.1)
    showAxes(target, p, hit.landing + 1.2)
    expect(blade.visible).toBe(false)
  })

  it('puts every participant on their own throw line even when checking in at an angle', () => {
    const { w } = play(4)
    for (const [i, p] of w.people.entries()) {
      expect(p.x).toBe(station(w, i).x)
      expect(p.z).toBe(throwZ)
      const shot = axePreview(p, p.x, 0)
      expect(Math.abs(shot.dx)).toBeLessThan(0.001)
      expect(shot.points).toBeGreaterThan(0)
    }
  })

  it('previews every ring on impact, keeps the blade attached to the moving board and doubles the last end', () => {
    const { game, w, p, me, input, run } = play(4, 1)
    const target = new Group()
    target.position.set(p.x, 1.65, -8.11)
    for (let n = 0; n < axeCount; n++) {
      const age = (game.now - w.goal) * 0.001
      let pitch = 0.24
      for (let attempt = 0; attempt < 4; attempt++) {
        const shot = axePreview({ ...p, pitch }, p.x, age)
        pitch = axePitch(targetHeight(n, shot.landing))
      }
      const preview = axePreview({ ...p, pitch }, p.x, age)
      const before = me.score
      input({ use: 'throw', pitch })
      expect(p.throws?.[n]).toMatchObject(preview)
      expect(preview.points).toBe(n >= 6 ? 20 : 10)
      expect(me.score).toBe(before)
      run(940)
      expect(me.score).toBe(before + preview.points)
      showAxes(target, p, preview.landing + 0.012)
      const tip = target.children[n].getWorldPosition(new Vector3())
      expect(tip.x - p.x).toBeCloseTo(preview.dx, 5)
      expect(tip.y - target.position.y).toBeCloseTo(preview.dy, 5)
      run(2300)
    }
    expect(me.score).toBe(120)
  })

  it('pauses a throw in flight and scores the original impact exactly once after a raid', () => {
    const { game, w, p, input, run, street, me } = play(4, 1)
    input({ use: 'throw', pitch: axePitch(1.65) })
    run(250)
    const t = game.now - w.goal
    street.raid.begin()
    w.raid!.until = game.now + 100
    for (let k = 0; k < 100 && w.raid; k++) game.advance(game.now + 50)
    expect(game.now - w.goal).toBe(t)
    expect(p.work).toBe(0)
    run(410)
    expect(me.score).toBe(0)
    run(1300)
    expect(p.work).toBe(1)
    expect(me.score).toBe(10)
  })
})

describe('Signal Laser Club', () => {
  it('starts a new sighting after an NPC gives control back to a person', () => {
    const { w, p, game, street, s } = play(2, 2)
    s.skill = 2
    const x = stopX(2) - 15
    game.now = w.goal + 2300
    Object.assign(p, { x, z: -18, yaw: Math.PI, pitch: -0.06, until: game.now + 950 })
    Object.assign(w.people[1], { x, z: -11 })
    const frame = (bot: boolean) => {
      game.now += 50
      street.outing.tick(0, 0.05, bot, { seq: 0, steer: 0, go: 0, yaw: p.yaw, pitch: p.pitch })
    }
    for (let n = 0; n < 14; n++) frame(true)
    for (let n = 0; n < 30; n++) frame(false)
    expect(p.tries).toBe(0)
    frame(true)
    expect(p.tries).toBe(0)
    for (let n = 0; n < 6; n++) frame(true)
    expect(p.tries).toBe(1)
  })

  it.each([0, 1, 2])('turns at a bounded speed and waits to acquire fresh targets at skill %i', (skill) => {
    const { w, p, game, street, s } = play(2, 2)
    s.skill = skill
    const x = stopX(2) - 15
    const u = { go: 0, steer: 0, seq: 0, yaw: 0, pitch: 0 }
    game.now = w.goal + 2300
    Object.assign(p, { x, z: -18, yaw: 0 })
    Object.assign(w.people[1], { x, z: -11 })
    const frame = () => {
      game.now += 50
      const previous = p.yaw
      street.outing.tick(0, 0.05, true, u)
      expect(Math.abs(angle(p.yaw - previous))).toBeLessThanOrEqual(0.29)
    }
    frame()
    expect(p.tries).toBe(0)
    p.yaw = Math.PI
    frame()
    frame()
    expect(p.tries).toBe(0)
    for (let n = 0; n < 25 && !p.tries; n++) frame()
    expect(p.tries).toBe(1)
  })

  it('holds NPC fire when the only visible opponent is behind a shield', () => {
    const { w, p, game, street, s } = play(2, 3)
    s.skill = 2
    const x = stopX(2)
    game.now = w.goal + 2350
    Object.assign(p, { x, z: -21, yaw: Math.PI })
    Object.assign(w.people[1], { x, z: -17, extra: game.now + 1400 })
    Object.assign(w.people[2], { x, z: -14 })
    for (let n = 0; n < 18; n++) {
      game.now += 50
      Object.assign(p, { x, z: -21 })
      street.outing.tick(0, 0.05, true, { go: 0, steer: 0, seq: 0, yaw: 0, pitch: 0 })
    }
    expect(p.tries).toBe(0)
    expect(Math.abs(angle(p.yaw - Math.PI))).toBeLessThan(0.24)
  })

  it('remembers the incoming direction and shows a clean streak without extra points', () => {
    const { w, p, me, input, run } = play(2, 3)
    run(3100)
    Object.assign(p, { x: stopX(2), z: -17 })
    Object.assign(w.people[1], { x: p.x + 4, z: -17 })
    Object.assign(w.people[2], { x: p.x - 4, z: -17 })
    input({ yaw: Math.PI / 2, pitch: -0.1, use: 'fire' })
    run(450)
    input({ yaw: -Math.PI / 2, pitch: -0.1, use: 'fire' })
    expect(me.score).toBe(2)
    expect(p.progress).toBe(2)
    p.z += 3
    expect(w.people[1].angle).toBeCloseTo(-Math.PI / 2)
    run(450)
    input({ yaw: Math.PI / 2, pitch: 0.84, use: 'fire' })
    expect(me.score).toBe(2)
    expect(p.progress).toBe(0)
  })

  it.each([
    [0.8, -0.08, 'Aim left'],
    [-0.8, -0.08, 'Aim right'],
    [0, 0.09, 'Aim lower'],
  ] as const)('coaches a near miss at offset %f and pitch %f', (offset, pitch, expected) => {
    const { w, p, me, input, run } = play(2, 2)
    run(3100)
    Object.assign(p, { x: stopX(2) - 15, z: -18 })
    Object.assign(w.people[1], { x: p.x + offset, z: -12 })
    input({ yaw: Math.PI, pitch, use: 'fire' })
    expect(me.score).toBe(0)
    expect(p.tag).toBe(expected)
  })

  it('stops at the visible face of cover and keeps a miss out of the score', () => {
    const { p, w, me, input, run } = play(2, 2)
    run(3100)
    const x = stopX(2) - 5
    Object.assign(p, { x, z: -17 })
    Object.assign(w.people[1], { x, z: -8 })
    input({ yaw: Math.PI, pitch: 0, use: 'fire' })
    expect(p.beam?.kind).toBe('cover')
    expect(p.beam?.z).toBeCloseTo(-12.7, 1)
    expect(me.score).toBe(0)
    run(450)
    input({ yaw: Math.PI, pitch: 0.94, use: 'fire' })
    expect(p.beam?.kind).toBe('wall')
    expect(p.beam?.y).toBeCloseTo(5.15, 1)
  })

  it('tags the nearest player, blocks shooting through their shield, and allows held fire after cooldown', () => {
    const { p, w, me, input, run } = play(2, 3)
    run(3100)
    const x = stopX(2)
    Object.assign(p, { x, z: -21 })
    Object.assign(w.people[1], { x, z: -15 })
    Object.assign(w.people[2], { x, z: -12 })
    const shot = { yaw: Math.PI, pitch: -0.082, hold: true }
    input({ ...shot, use: 'fire' })
    expect(me.score).toBe(1)
    expect(p.beam?.target).toBe(1)
    expect(p.beam?.z).toBeCloseTo(-15, 1)
    const through = w.people[1].extra
    run(900, () => shot)
    expect(p.beam?.kind).toBe('shield')
    expect(me.score).toBe(1)
    expect(w.people[1].extra).toBe(through)
    expect(w.people[2].extra).toBe(0)
    run(930, () => shot)
    expect(me.score).toBe(2)
    expect(p.tries).toBeGreaterThanOrEqual(5)
  })

  it('keeps each opening direction free of a nearby barricade', () => {
    const { w, s, game, run } = play(2)
    run(3050)
    for (let i = 0; i < 6; i++) {
      const q = w.people[i]
      const trace = laserTrace(w, s, i, game.now)
      expect(Math.hypot(trace.x - q.x, trace.z - q.z)).toBeGreaterThan(9)
    }
  })

  it('gives the last remaining player an aimable moving practice drone', () => {
    const { w, p, input, game, me, run } = play(2, 1)
    run(3100)
    const target = tagDrone(w, 0, game.now)
    const dx = target.x - p.x,
      dz = target.z - p.z
    const yaw = Math.atan2(dx, -dz)
    const pitch = Math.atan2(target.y - eye(p, 0), Math.hypot(dx, dz))
    input({ yaw, pitch, use: 'fire' })
    expect(me.score).toBe(1)
    expect(p.beam?.kind).toBe('drone')
    expect(tagDrone(w, 0, game.now).z).not.toBe(target.z)
  })

  it('holds a tag shield and its remaining cooldown steady through an interruption', () => {
    const { p, w, game, input, run, street } = play(2, 2)
    run(3100)
    Object.assign(p, { x: stopX(2), z: -18 })
    Object.assign(w.people[1], { x: p.x, z: -15 })
    input({ yaw: Math.PI, pitch: -0.136, use: 'fire' })
    const other = w.people[1]
    const before = [other.extra - game.now, other.until - game.now]
    street.raid.begin()
    w.raid!.until = game.now + 100
    for (let k = 0; k < 100 && w.raid; k++) game.advance(game.now + 50)
    expect([other.extra - game.now, other.until - game.now]).toEqual(before)
    expect(p.beam?.kind).toBe('hit')
  })
})

describe('Gull Point Charters', () => {
  it('accepts a fresh cast exactly when recovery ends, even after a premature tap', () => {
    const { game, run, input, p } = play(6, 1)
    run(8400)
    input({ use: 'cast' })
    const timeout = game.now + 7600
    while (p.work && game.now < timeout) game.advance(game.now + 50)
    expect(p.work).toBe(0)
    const ready = p.until
    while (game.now < ready - 25) game.advance(Math.min(game.now + 50, ready - 25))
    input({ use: 'cast' })
    expect(p.tries).toBe(1)
    game.advance(ready)
    input({ use: 'cast' })
    expect(p.tries).toBe(2)
  })

  it('starts the return at lines-in without a negative departure countdown', () => {
    const { w, p, game, run, input } = play(6, 1)
    run(w.limit - sailingMs - game.now - 2450)
    input({ use: 'cast' })
    expect(p.tries).toBe(0) // Even an instant shoal bite cannot be landed in time.
    expect(voyage(w, game.now)).toMatchObject({ lineMs: 2450, fishing: true, casting: false })
    run(2450)
    expect(voyage(w, game.now)).toMatchObject({ lineMs: 0, fishing: false, returning: true })
  })

  it('still lets a hooked fish be landed just before the return', () => {
    const { w, p, game, run, input, me } = play(6, 1)
    run(w.limit - sailingMs - game.now - 6500)
    input({ use: 'cast', pitch: -0.46 })
    expect(p.tries).toBe(1)
    // Use a particular bite time to test a fight across the last-cast cutoff.
    p.until = w.limit - sailingMs - 4050
    run(6500, () => ({ hold: p.energy < 0.58 }))
    expect(me.secondary).toBe(1)
    expect(p.carry).toBe(-1)
    expect(p.line).toBeUndefined()
  })

  it('gives a well placed cast into moving fish a quicker bite at the same weight', () => {
    const land = (near: boolean) => {
      const { p, game, w, input, run } = play(6, 1)
      run(9150)
      const shoal = school((game.now - w.goal) / 1000)
      input({ use: 'cast', pitch: (shoal.range - 11) / 14, yaw: shoal.yaw + (near ? 0 : 0.53) })
      return { wait: p.until - game.now, weight: p.progress, stop: p.line?.school }
    }
    const good = land(true),
      wide = land(false)
    expect(good.stop).toBe(true)
    expect(wide.stop).toBe(false)
    expect(good.wait).toBeGreaterThan(1300)
    expect(good.wait).toBeLessThan(wide.wait - 450)
    expect(good.weight).toBe(wide.weight)
  })

  it('moves the float with the hooked fish and preserves the line through a patrol', () => {
    const { p, game, street, w, input, run } = play(6, 1)
    run(8500)
    input({ use: 'cast', pitch: 0.23, yaw: Math.PI })
    run(p.until - game.now + 780, () => ({ hold: p.energy < 0.57, steer: 0.7 }))
    const runNow = fishRun(p, game.now)
    const cast = castFrame(p, game.now)
    const mark = castPoint(p, { x: p.x, y: 2, z: p.z }, cast)
    expect(Math.abs(mark.x - p.x)).toBeGreaterThan(0.3)
    expect(Math.atan2(mark.x - p.x, p.z - mark.z)).toBeCloseTo(runNow.yaw, 4)
    expect(Math.abs(angle(rodBearing(p) - p.yaw))).toBeGreaterThan(0.05)
    const line = structuredClone(p.line)
    street.raid.begin()
    w.raid!.until = game.now + 100
    for (let k = 0; k < 600 && w.raid; k++) game.advance(game.now + 50)
    expect(w.step).toBe('activity')
    expect(p.line).toEqual(line)
    expect(fishRun(p, game.now)).toEqual(runNow)
    expect(castFrame(p, game.now)).toEqual(cast)
  })

  it.each([-0.48, -0.21, 0.21])(
    'rewards tracking a fish at pitch %f while preserving a one-button catch',
    (pitch) => {
      function landed(mode: 'follow' | 'still' | 'away') {
        const { p, game, input, run, me } = play(6, 1)
        run(8400)
        input({ use: 'cast', pitch, yaw: Math.PI })
        const bite = p.until
        for (let n = 0; n < 310 && !me.score && p.work; n++) {
          const fish = fishRun(p, game.now)
          const yaw = mode === 'follow' ? fish.yaw : mode === 'away' ? Math.PI + 0.32 : Math.PI
          run(50, () => ({ hold: p.energy < 0.58, yaw }))
        }
        expect(me.score).toBe(p.progress)
        expect(me.secondary).toBe(1)
        return game.now - bite
      }
      const fast = landed('follow'),
        basic = landed('still')
      expect(fast).toBeLessThan(basic - 100)
      expect(basic).toBeLessThan(landed('away'))
    },
  )

  it('distinguishes too much tension from too much slack', () => {
    for (const hold of [true, false]) {
      const { p, input, run, me } = play(6, 1)
      run(8400)
      input({ use: 'cast', pitch: 0.23 })
      run(6900, () => ({ hold }))
      expect(me.score).toBe(0)
      expect(p.work).toBe(0)
      expect(p.tag).toContain(hold ? 'Snapped' : 'Slack')
    }
  })

  it('keeps the short, standard and deep cast spot visible from a phone or desktop', () => {
    const { p } = play(6, 1)
    for (const aim of [-1.24, -0.49, -0.25, 0.18, 0.31, 1.24]) {
      const range = Math.min(15, Math.max(3.6, 11 + 14 * aim))
      const expected = Math.atan2(-2.16, range)
      expect(Math.abs(castPitch(p, aim, 0) - expected)).toBeLessThan(0.25)
    }
  })

  it.each([-0.47, -0.18, 0.25])(
    'launches right from the tip and touches down at the chosen range for pitch %f',
    (pitch) => {
      const { game, p, input, run } = play(6, 1)
      run(8250)
      const yaw = Math.PI + 0.29
      input({ use: 'cast', pitch, yaw })
      const tip = { x: p.x - 0.62, y: 2.13, z: p.z + 2.01 }
      const start = p.firedAt!
      const point = (ms: number) => castPoint(p, tip, castFrame(p, start + ms))
      const release = point(castLaunchMs)
      expect(release.x).toBeCloseTo(tip.x, 5)
      expect(release.z).toBeCloseTo(tip.z, 5)
      expect(Math.abs(release.y - point(castLaunchMs - 1).y)).toBeLessThan(0.007)
      expect(point(castLaunchMs + 360).y).toBeGreaterThan(release.y + 0.41)
      const landing = point(1190)
      expect(landing.y).toBeLessThan(0.16)
      expect(landing.x).toBeCloseTo(p.x + Math.sin(yaw) * p.extra, 4)
      expect(landing.z).toBeCloseTo(p.z - Math.cos(yaw) * p.extra, 4)
      run(p.until - game.now + 730, () => ({ hold: true }))
      const reel = castFrame(p, game.now)
      expect(reel.bend).toBeGreaterThan(0.04)
      expect(reel.reeled).toBeGreaterThan(0)
      expect(reel.distance).toBeLessThan(p.extra)
    },
  )

  it('allows a new cast after a slack line, rewards the selected species and leaves no line out on the trip home', () => {
    const { game, p, w, input, me, run } = play(6, 1)
    run(8250)
    input({ use: 'cast', pitch: 0.3 })
    run(7200)
    expect(me.score).toBe(0)
    expect(p.work).toBe(0)
    input({ use: 'cast', pitch: 0.3 })
    const weight = p.progress
    expect(weight).toBeGreaterThanOrEqual(7)
    run(12700, () => ({ hold: p.energy < 0.58 }))
    expect([me.score, me.secondary]).toEqual([weight, 1])
    run(w.limit - 8150 - game.now)
    input({ use: 'cast' })
    run(330)
    expect(p.work).toBe(0)
    expect(p.carry).toBe(-1)
    expect([me.score, me.secondary]).toEqual([weight, 1])
  })
})

describe('The Bucking Cod', () => {
  it('shows when grip is refilling and explains why holding again too soon pauses recovery', () => {
    const { run, w, p } = play(8, 1)
    run(2650, () => ({ hold: true }))
    expect(activityAction(w, 0)?.label).toBe('Release grip')
    run(500, () => ({ hold: false }))
    expect(activityAction(w, 0)?.label).toBe('Recovering…')
    const charge = p.extra
    run(250, () => ({ hold: true }))
    expect(p.extra).toBe(charge)
    expect(activityAction(w, 0)?.label).toBe('Release grip')
    run(1450, () => ({ hold: false, steer: Math.max(-1, Math.min(1, -p.angle / 1.88 - p.energy * 2.8)) }))
    expect(activityAction(w, 0)?.label).toBe('Hold grip')
  })

  const centre = (p: { angle: number; energy: number }) =>
    Math.max(-1, Math.min(1, -p.angle / 1.88 - p.energy * 2.8))

  it('shifts rider weight progressively instead of reversing a full lean in one tick', () => {
    const { p, run } = play(8, 1)
    run(100, () => ({ steer: 1 }))
    expect(p.work).toBeGreaterThan(0.5)
    expect(p.work).toBeLessThan(0.95)
    run(50, () => ({ steer: -1 }))
    expect(Math.abs(p.work)).toBeLessThan(0.4)
    run(230, () => ({ steer: -1 }))
    expect(p.work).toBeLessThan(-0.8)
  })

  it('lets riders meet the pitching bull with their weight and save grip without adding points', () => {
    const measure = (go: number) => {
      const { p, run, me } = play(8, 1)
      run(4950, () => ({ steer: centre(p) }))
      run(1250, () => ({ steer: centre(p), go, hold: true }))
      expect(p.tries).toBe(0)
      expect(me.score).toBe(62)
      return { grip: p.extra, pitch: p.saddle?.posture, force: Math.abs(p.angle), balance: me.secondary }
    }
    const right = measure(1),
      neutral = measure(0),
      wrong = measure(-1)
    expect(right.pitch).toBeGreaterThan(0.9)
    expect(wrong.pitch).toBeLessThan(-0.9)
    expect(right.grip).toBeGreaterThan(neutral.grip + 0.05)
    expect(neutral.grip).toBeGreaterThan(wrong.grip + 0.05)
    expect(right.force).toBeLessThan(wrong.force)
    expect(right.balance).toBeGreaterThan(wrong.balance)
  })

  it('preserves a balanced streak through a raid and clears it when the rider falls', () => {
    const { p, game, run, street, w } = play(8, 1)
    run(6250, () => ({ steer: centre(p), go: 1 }))
    expect(p.saddle?.centred).toBeGreaterThan(5)
    const before = structuredClone(p.saddle)
    street.raid.begin()
    w.raid!.until = game.now + 100
    for (let k = 0; k < 100 && w.raid; k++) game.advance(game.now + 50)
    expect(p.saddle).toEqual(before)
    for (let n = 0; !p.finish && n < 60; n++) run(50, () => ({ steer: 1 }))
    expect(p.finish).toBe(1)
    expect(p.saddle?.centred).toBe(0)
    expect(p.saddle?.posture).toBe(0)
    expect(p.saddle?.longest).toBeGreaterThan(6)
  })

  it('gives riders a readable opening sway and still throws an idle rider', () => {
    const { p, run, me } = play(8, 1)
    run(2150)
    expect(p.tries).toBe(0)
    expect(p.energy).toBeGreaterThan(0.2)
    expect(me.score).toBe(21)
    run(1500)
    expect(p.tries).toBe(1)
    expect(p.finish).toBe(1)
  })
  it('rewards counter-leaning, runs grip out and waits for a release before recharging', () => {
    const { p, run, me } = play(8, 1)
    run(1200, () => ({ hold: true, steer: centre(p) }))
    expect(p.saddle?.gripping).toBe(true)
    expect(p.extra).toBeCloseTo(0.496, 2)
    run(1650, () => ({ hold: true, steer: centre(p) }))
    expect(p.extra).toBe(0)
    expect(p.saddle?.locked).toBe(true)
    run(480, () => ({ steer: centre(p) }))
    expect(p.extra).toBeGreaterThan(0)
    run(360, () => ({ hold: true, steer: centre(p) }))
    expect(p.saddle?.gripping).toBe(false)
    run(2230, () => ({ steer: centre(p) }))
    expect(p.saddle?.locked).toBe(false)
    run(240, () => ({ hold: true, steer: centre(p) }))
    expect(p.saddle?.gripping).toBe(true)
    expect(me.score).toBeGreaterThanOrEqual(61)
  })
  it('keeps the side, flight and remount clock through a raid, without scoring an empty saddle', () => {
    const { game, w, street, p, run, me } = play(8, 1)
    run(810, () => ({ steer: 1 }))
    expect(p.finish).toBe(1)
    const score = me.score
    const frame = tossFrame(p, game.now)
    expect(frame.x).toBeLessThan(0)
    expect(frame.lift).toBeGreaterThan(0)
    expect(frame.pull).toBeGreaterThan(0.4)
    street.raid.begin()
    w.raid!.until = game.now + 100
    for (let k = 0; k < 100 && w.raid; k++) game.advance(game.now + 50)
    expect(tossFrame(p, game.now)).toEqual(frame)
    run(1310)
    expect(me.score).toBe(score)
    expect(tossFrame(p, game.now).x).toBeCloseTo(-1.14, 1)
    run(1400)
    expect(p.finish).toBe(0)
    expect(me.score).toBeGreaterThan(score)
    expect(tossFrame(p, game.now).pull).toBe(0)
  })
  it('changes rhythm in each 20 second heat and keeps precise play competitive for a full minute', () => {
    const { w, p, me, run } = play(8, 1)
    const rms = (at: number) =>
      Math.sqrt(
        Array.from({ length: 200 }, (_, n) => bullPush(at + n / 10) ** 2).reduce((a, b) => a + b) / 200,
      )
    expect(rms(20)).toBeGreaterThan(rms(0))
    expect(rms(40)).toBeGreaterThan(rms(20))
    run(61000, () => ({ steer: centre(p) }))
    expect(w.step).toBe('places')
    expect(p.tries).toBe(0)
    expect(me.score).toBe(600)
    expect(me.secondary).toBeLessThan(0)
  })
})
describe('Venue resolution', () => {
  it('clips a downward shot to the top of a laser barricade', () => {
    const { p, w, s, run, game } = play(2, 2)
    run(3150)
    Object.assign(p, { x: stopX(2) - 5, z: -17, lift: 1.1 })
    const trace = laserTrace(w, s, 0, game.now, { yaw: Math.PI, pitch: -Math.atan2(eye(p, 0) - 2.5, 5) })
    expect(trace.kind).toBe('cover')
    expect(trace.y).toBeCloseTo(2.5, 3)
    expect(trace.z).toBeCloseTo(-12, 3)
  })
})

describe('Full AI rounds', () => {
  it.each([40, 50, 80])(
    'keeps a two-rider showdown competitive at every skill level with %i ms steps',
    (step) => {
      const times = [0, 1, 2].map((skill) => {
        const { game, w, s } = play(8, 2, 37)
        s.skill = skill
        s.players.forEach((q) => (q.online = false))
        for (let n = 0; n < 66000 && w.step === 'activity'; n += step) game.advance(game.now + step)
        expect(w.step).toBe('places')
        return s.players[0].score + s.players[1].score
      })
      expect(times[1] - times[0]).toBeGreaterThan(25)
      expect(times[2] - times[1]).toBeGreaterThan(25)
    },
  )

  it.each([2, 4, 6, 8])('finishes, ranks the actual score and raises the challenge at stop %i', (stop) => {
    const outcomes = [0, 1, 2].map((skill) => {
      const { w, s, run } = play(stop, 6, 37)
      s.skill = skill
      s.players.forEach((q) => (q.online = false))
      run(95000)
      expect(w.step).toBe('places')
      expect(new Set(s.order)).toEqual(new Set(names))
      const scores = s.order.map((id) => s.players[names.indexOf(id)].score)
      expect(scores).toEqual([...scores].sort((a, b) => b - a))
      expect(scores.every(Number.isFinite)).toBe(true)
      expect(w.people.every((p) => p.carry < 0)).toBe(true)
      return scores.reduce((a, b) => a + b, 0)
    })
    expect(outcomes[1]).toBeGreaterThan(outcomes[0])
    expect(outcomes[2]).toBeGreaterThan(outcomes[1])
  })
})

describe('Opening actions', () => {
  it.each([['fire', 2], ['throw', 4]] as const)(
    'an early %s attempt never postpones the first legal shot',
    (use, stop) => {
      const { game, p, input, run } = play(stop, 2)
      run(stop === 2 ? 3200 : 400)
      input({ use })
      const ready = p.until
      while (game.now < ready - 25) game.advance(Math.min(game.now + 50, ready - 25))
      input({ use })
      expect(p.tries).toBe(1)
      game.advance(ready)
      input({ use })
      expect(p.tries).toBe(2)
    },
  )

  it('accepts the last player’s first axe as soon as check-in closes', () => {
    const { w, p, input, run, street } = play(4, 1)
    const start = station(w, 0)
    w.goal = 0
    Object.assign(p, { x: start.x, z: start.z - 1.8, inside: false, stamp: 0, carry: -1 })
    input({ use: 'order', yaw: Math.PI, pitch: -0.34 })
    expect(p.inside).toBe(true)
    street.outing.after()
    expect(w.goal).toBeGreaterThan(0)
    run(110)
    input({ use: 'throw', pitch: axePitch(1.65) })
    expect(p.tries).toBe(1)
    expect(p.throws?.[0]?.points).toBe(10)
    input({ use: 'throw', pitch: axePitch(1.65) })
    expect(p.tries).toBe(1)
  })

  it('puts the practice drone in front of every possible solo spawn', () => {
    const { w, s } = play(2)
    for (const [i, p] of w.people.entries()) {
      s.players.forEach((q, j) => (q.caught = j === i ? '' : 'Previous stop'))
      const drone = tagDrone(w, i, w.goal)
      const along = (drone.x - p.x) * Math.sin(p.yaw) - (drone.z - p.z) * Math.cos(p.yaw)
      expect(along).toBeGreaterThan(5)
    }
  })
})
