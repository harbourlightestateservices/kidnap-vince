import { describe, expect, it } from 'vitest'
import { Group, Vector3 } from 'three'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { eye, station, stopX, type Input } from '../shared/sim'
import {
  bullPush,
  laserTrace,
  tagDrone,
  axeCount,
  axePitch,
  axePreview,
  throwZ,
  targetHeight,
} from '../shared/activities'
import { tossFrame, castFrame, castPoint, castPitch, castLaunchMs } from '../src/activityMotion'
import { showAxes } from '../src/axes'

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
  const centre = (p: { angle: number; energy: number }) =>
    Math.max(-1, Math.min(1, -p.angle / 1.88 - p.energy * 2.8))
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
