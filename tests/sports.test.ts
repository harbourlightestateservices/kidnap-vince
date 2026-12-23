import { describe, it, expect } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { practice } from '../shared/festival'
import sports, { type Round, type Sport } from '../shared/festival/sports'
import { climbingRoute, catchBand, afterGrip } from '../shared/festival/sports-rules'
import { climbContact, climbGuide, climbPose, climbSeat, motionAge, rise } from '../src/festival/climb-guide'
import { Arena, type Frame } from '../src/festival/sports-art'
import { climbArm } from '../src/festival/sports-climb-arms'
import { climbControls, climbLayout } from '../src/festival/sports-climb-input'

const places = [61] as const
function fixture<K extends Sport>(place: K, n = 1, seed = 944) {
  const m = practice(place, sports.duration, seed)
  for (const a of m.people) {
    a.bot = false
    a.active = a.i < n
  }
  const d = sports.init(m)
  const p = d.players[0] as Extract<Round, { game: K }>
  let stopped = false
  const step = (ms: number, delta = 40) => {
    while (ms > 0 && !stopped) {
      const dt = Math.min(ms, delta)
      m.elapsed += dt
      stopped = !!sports.tick(d, m, dt * 0.001)
      ms -= dt
    }
    return stopped
  }
  const act = (cmd: string, i = 0) => sports.act(d, m, i, cmd)
  const standings = () => sports.rank(d, m)
  return { d, m, p, step, act, standings }
}
describe('Independent climbing rounds', () => {
  it('keeps grips bolted to the wall as a second hand replaces the lead on a faster pull', () => {
    const { d, p, m, act } = fixture(61)
    const before = [0, 1].map((i) => climbContact(p, i, 1000))
    const row = climbingRoute(d.seed, 0)
    m.elapsed = Math.round(1.5 * row.period - row.start)
    act('hold:' + row.fast)
    for (let arm = 0; arm < 2; arm++) {
      const start = climbContact(p, arm, 0)
      const end = climbContact(p, arm, motionAge(p, p.wait))
      expect(start.y).toBeCloseTo(before[arm].y, 5)
      expect(end.y).toBeCloseTo(end.anchor, 5)
      expect(end.y).toBeGreaterThan(start.y + 0.5)
      for (let time = p.held; time <= p.wait; time += 10) {
        const contact = climbContact(p, arm, motionAge(p, time))
        expect([start.anchor, end.anchor]).toContain(contact.anchor)
        expect(contact.y).toBeGreaterThanOrEqual(start.y)
        expect(contact.y).toBeLessThanOrEqual(end.y + 0.00001)
        const support = climbContact(p, 1 - arm, motionAge(p, time))
        expect(Math.min(contact.arc, support.arc)).toBeLessThan(0.001)
      }
    }
  })
  it('replaces a cleared height goal with gold, summit and a final score instead of overfilling it', () => {
    const { p } = fixture(61)
    expect(climbGuide(p).goal).toBe(30)
    expect(climbGuide({ ...p, height: 30 }).goal).toBe(46)
    expect(climbGuide({ ...p, height: 46 }).goal).toBe(48)
    expect(climbGuide({ ...p, height: 48, doubles: 9 }).label).toContain('100')
    expect(climbGuide({ ...p, height: 48, doubles: 0 }).label).toContain('94')
  })
  it('keeps the steady route viable while six timed doubles can complete a 100-point ascent', () => {
    const { p, m, d, act, standings } = fixture(61)
    const take = (fast: boolean) => {
      const row = climbingRoute(d.seed, p.height)
      m.elapsed = p.wait
      if (fast) while (!catchBand(row, m.elapsed)) m.elapsed += 10
      act('hold:' + (fast ? row.fast : row.steady))
    }
    for (let n = 0; n < 30; n++) take(false)
    expect(standings()[0]).toMatchObject({ score: 60, perfect: false })
    for (let n = 0; n < 6; n++) take(true)
    for (let n = 0; n < 4; n++) take(false)
    expect(standings()[0]).toMatchObject({ score: 90, perfect: true })
    take(false)
    take(false)
    expect(m.elapsed).toBeLessThan(m.duration)
    expect(standings()[0]).toMatchObject({ score: 100, perfect: true })
    expect(standings()[0].detail).toMatch(/6 doubles/)
  })
  it('rewards the centre of a timed grip with a quicker pull and identifies an early or late attempt', () => {
    const { p, m, d, act } = fixture(61)
    const route = climbingRoute(d.seed, 0)
    function choose(phase: number) {
      m.elapsed = Math.round((phase + 1) * route.period - route.start)
      act('hold:' + route.fast)
    }
    choose(0.08)
    expect(p).toMatchObject({ feedback: 'early', height: 0, misses: 1 })
    choose(0.92)
    expect(p).toMatchObject({ feedback: 'late', height: 0, misses: 2 })
    m.elapsed = Math.round(2.5 * route.period - route.start)
    act('hold:' + route.fast)
    expect(p).toMatchObject({ feedback: 'perfect', height: 2, doubles: 1 })
    expect(p.wait - p.held).toBeLessThan(900)
    const second = climbingRoute(d.seed, 2)
    m.elapsed = p.wait - 1
    act('hold:' + second.steady)
    expect(p.height).toBe(2)
    m.elapsed = p.wait
    act('hold:' + second.steady)
    expect(p).toMatchObject({ height: 3, doubles: 1, feedback: 'steady' })
  })
  it('breaks a height tie by who reached it first, then by fewer slips, regardless of seat', () => {
    const { m, d, act, standings } = fixture(61, 3)
    const row = climbingRoute(d.seed, 0)
    act('hold:' + (3 - row.fast - row.steady), 1)
    m.elapsed = 1200
    act('hold:' + row.steady, 1)
    act('hold:' + row.steady, 2)
    m.elapsed = 1300
    act('hold:' + row.steady)
    expect(standings().map((p) => p.i)).toEqual([2, 1, 0])
  })
  it('never gives full shortcut credit for the last half metre or extra input above the summit', () => {
    const { p, m, d, act, standings } = fixture(61)
    for (let n = 0; n < 47; n++) {
      m.elapsed = p.wait
      act('hold:' + climbingRoute(d.seed, p.height).steady)
    }
    const row = climbingRoute(d.seed, p.height)
    m.elapsed = p.wait
    while (!catchBand(row, m.elapsed)) m.elapsed += 10
    act('hold:' + row.fast)
    expect(p).toMatchObject({ height: 48, doubles: 0 })
    expect(standings()[0].score).toBe(94)
    const end = { ...p }
    m.elapsed = p.wait + 120
    act('hold:' + row.fast)
    expect(p).toEqual(end)
  })
  it('tracks only the people in this activity and drops a seat after departure', () => {
    const { m, d, step } = fixture(61, 3)
    expect(d.mask).toBe(7)
    m.people[1].active = false
    step(60)
    expect(d.mask).toBe(5)
  })
  it('keeps the active climber on their own hands and follows only participating seats while watching', () => {
    const { d, m, step } = fixture(61, 3)
    expect(climbSeat(d, 1, 2)).toBe(1)
    expect(climbSeat(d, -1, 2)).toBe(2)
    m.people[2].active = false
    step(40)
    expect(climbSeat(d, -1, 2)).toBe(0)
  })
  it.each(places)('ignores locked, inactive, early and impossible commands at stop %i', (place) => {
    const { d, m, act, standings } = fixture(place, 2)
    const before = JSON.stringify(d)
    const commands = [
      'load',
      'shoot',
      'lift:0',
      'hold:2',
      'tile:17',
      'trick:1',
      'catch',
      'score:100',
      'lift:NaN',
      'tile:-1',
      'trick:9',
      'hold:3',
      '127.7',
      '',
    ]
    m.elapsed = -1
    for (const cmd of commands) act(cmd)
    m.elapsed = 1000
    m.people[1].locked = true
    for (const i of [-1, 1, 2, 6]) for (const cmd of commands) act(cmd, i)
    expect(JSON.stringify(d)).toBe(before)
    expect(standings().map((r) => r.score)).toEqual([0, 0])
  })
  it.each(places)(
    'ends on a hard clock, excludes departing players and keeps the snapshot small at %i',
    (place) => {
      const { d, m, step, standings } = fixture(place, 6)
      for (const a of m.people) a.bot = true
      step(11235)
      m.people[4].active = false
      expect(step(sports.duration - 11235)).toBe(true)
      expect(sports.duration).toBeLessThanOrEqual(54000)
      expect(JSON.stringify(d).length).toBeLessThan(2100)
      const rank = standings()
      expect(rank).toHaveLength(5)
      expect(rank.map((r) => r.i)).not.toContain(4)
      expect(rank[0].score).toBeGreaterThanOrEqual(60)
      for (const [i, r] of rank.entries()) {
        expect(Number.isInteger(r.score)).toBe(true)
        expect(r.score).toBeLessThanOrEqual(i ? rank[i - 1].score : 100)
        expect(r.perfect).toBe(r.score >= 90)
        expect(r.detail).toMatch(/\d/)
      }
    },
  )
  it('accepts a steady grip, blocks instant repeats, and gives a double step on a timed shortcut', () => {
    const { p, d, m, act, step } = fixture(61)
    const row = climbingRoute(d.seed, 0)
    act('hold:' + row.steady)
    act('hold:' + row.steady)
    expect(p.height).toBe(1)
    step(1250)
    const next = climbingRoute(d.seed, 1)
    while (!catchBand(next, m.elapsed)) step(30)
    act('hold:' + next.fast)
    expect(p.height).toBe(3)
    step(1250)
    const third = climbingRoute(d.seed, 3)
    while (catchBand(third, m.elapsed)) step(30)
    act('hold:' + third.fast)
    expect(p.height).toBe(3)
    expect(p.misses).toBe(1)
  })
})

it('keeps a steady clear possible while making the steep pitches worth timing', () => {
  const { p, d, m, act, standings } = fixture(61)
  const times: number[] = []
  for (let n = 0; n < 48; n++) {
    if (n === 30) expect(standings()[0].score).toBe(60)
    m.elapsed = p.wait + 220
    act('hold:' + climbingRoute(d.seed, p.height).steady)
    times.push(p.wait - m.elapsed)
    if (m.elapsed >= m.duration) break
  }
  expect(standings()[0].score).toBeGreaterThanOrEqual(60)
  expect(standings()[0].score).toBeLessThan(90)
  expect(times[13]).toBeGreaterThan(times[2] + 220)
})
it('makes repeating A S D unreliable when those taps include loose holds', () => {
  const grades = Array.from({ length: 40 }, (_, id) => {
    const { m, step, act, standings } = fixture(61, 1, (21 + id) * 928673)
    const cadence = [160, 180, 200, 240, 317][id % 5]
    while (!step(cadence)) act('hold:' + ((m.elapsed / cadence) % 3))
    return standings()[0].score
  })
  expect(grades.filter((score) => score >= 60).length).toBeLessThan(10)
  expect(Math.max(...grades)).toBeLessThan(90)
})

describe('The Crag · reading the wall and recovering', () => {
  const startAt = (height: number, stamina = 100) => {
    const game = fixture(61)
    Object.assign(game.p, { height, from: height, stamina })
    const row = climbingRoute(game.d.seed, height)
    const timed = (phase = 0.5) => {
      game.m.elapsed = Math.round((1 + phase) * row.period - row.start)
      game.act('hold:' + row.fast)
    }
    const other = () => game.act('hold:' + (3 - row.steady - row.fast))
    return { ...game, row, timed, other }
  }
  it('prices a traverse and an overhang separately, with stamina back for a centred jump', () => {
    const spend = (height: number, cross: boolean, phase: number) => {
      const { p, timed, row } = startAt(height)
      p.column = cross ? (row.fast === 0 ? 2 : 0) : row.fast
      timed(phase)
      expect(p.height).toBe(height + 2)
      return 100 - p.stamina!
    }
    const flat = spend(0, false, 0.4)
    expect(flat).toBeGreaterThan(0)
    expect(spend(0, true, 0.4)).toBeGreaterThan(flat)
    expect(spend(12, false, 0.4)).toBeGreaterThan(flat)
    expect(spend(0, false, 0.5)).toBeLessThan(flat)
  })
  it('forecasts a cheaper jump by lining up on the steady grip first', () => {
    const { p, d, m, act, row } = startAt(3, 14)
    p.column = 0
    const line = afterGrip(d.seed, p, row)!
    expect(line).toEqual({ lane: 1, cost: 11 })
    act('hold:' + row.steady)
    expect(p.stamina).toBe(20)
    const next = climbingRoute(d.seed, p.height)
    m.elapsed = Math.round(2.4 * next.period - next.start)
    act('hold:' + line.lane)
    expect(p).toMatchObject({ height: 6, stamina: 9, doubles: 1 })
    expect(afterGrip(d.seed, { ...p, height: 46 }, climbingRoute(d.seed, 46))).toBeUndefined()
  })
  it('lets every approach trade a slower half metre for rest and a single automatic catch', () => {
    for (const height of [11, 24, 37]) {
      const { p, d, m, other, act, step, row } = startAt(height, 20)
      const direct = startAt(height, 20)
      direct.act('hold:' + row.steady)
      other()
      expect(p).toMatchObject({ height: height + 1, clipped: true, feedback: 'clip' })
      expect(p.wait).toBeGreaterThan(direct.p.wait)
      expect(p.stamina!).toBeGreaterThan(direct.p.stamina! + 25)
      const overhang = climbingRoute(d.seed, height + 1)
      const hazard = 'hold:' + (3 - overhang.steady - overhang.fast)
      m.elapsed = p.wait
      act(hazard)
      expect(p).toMatchObject({ height: height + 1, fall: 'clipped', clipped: false, misses: 1 })
      step(p.wait - m.elapsed)
      act(hazard)
      expect(p.fall).toBe('sliding')
      step(1200)
      expect(p).toMatchObject({ height: height - 1, fall: 'dropped', misses: 2 })
    }
  })
  it('allows a deliberate rope catch after a miss, without accepting a second reach or an early brace', () => {
    const { p, d, m, step, act, other, row } = startAt(8)
    other()
    act('brace')
    expect(p.fall).toBe('sliding')
    step(420)
    act('hold:' + row.steady)
    expect(p.height).toBe(8)
    act('brace')
    expect(p.fall).toBe('caught')
    step(p.wait - m.elapsed)
    expect(p.height).toBe(8)
    other()
    step(1100)
    act('brace')
    expect(p).toMatchObject({ height: 7, fall: 'dropped' })
    step(p.wait - m.elapsed)
    act('hold:' + climbingRoute(d.seed, 7).steady)
    expect(p).toMatchObject({ height: 8, misses: 2, feedback: 'steady' })
    expect(p.fall).toBeUndefined()
  })
  it('returns to the forgiving start after a fall without reporting another drop on the next miss', () => {
    const { p, d, m, act, other, step } = startAt(4)
    other()
    step(p.wait - m.elapsed)
    expect(p).toMatchObject({ height: 3, fall: 'dropped' })
    const row = climbingRoute(d.seed, 3)
    act('hold:' + (3 - row.steady - row.fast))
    step(p.wait - m.elapsed)
    expect(p.height).toBe(3)
    expect(p.fall).toBeUndefined()
  })
  it('makes tired jumps risky and lets the player shake out without moving or changing a tiebreak', () => {
    const tired = startAt(18, 2)
    tired.timed()
    expect(tired.p).toMatchObject({ feedback: 'spent', fall: 'sliding', height: 18, doubles: 0 })
    const { p, act, row, step } = startAt(18, 2)
    const arrival = p.held
    act('shake')
    expect(p.stamina!).toBeGreaterThan(30)
    expect(p).toMatchObject({ height: 18, held: arrival, feedback: 'shake' })
    const copy = { ...p }
    act('shake')
    act('hold:' + row.steady)
    expect(p).toEqual(copy)
    step(p.wait)
    act('hold:' + row.steady)
    expect(p.stamina!).toBeGreaterThan(copy.stamina!)
    expect(p.height).toBe(19)
  })
  it('resolves a late fall before scoring and preserves old in-progress saves', () => {
    const { p, m, act, step, other, standings } = startAt(30)
    delete p.stamina
    delete p.clipped
    m.elapsed = m.duration - 150
    other()
    expect(step(150)).toBe(true)
    expect(standings()[0].score).toBeLessThan(60)
    expect(Number.isFinite(p.stamina)).toBe(true)
    const saved = { ...p }
    act('brace')
    expect(p).toEqual(saved)
  })
  it('lets stand-ins use the same clips, avoid exhausted jumps and improve on harder settings', () => {
    const field = (difficulty: number) => {
      const { m, d, step, standings } = fixture(61, 6)
      m.difficulty = difficulty
      for (const seat of m.people) seat.bot = true
      let clipped = false,
        spent = false
      while (!step(100)) {
        clipped ||= d.players.some((p) => p.clipped)
        spent ||= d.players.some((p) => p.feedback === 'spent')
      }
      expect(clipped).toBe(true)
      expect(spent).toBe(false)
      return standings().reduce((sum, r) => sum + r.score, 0)
    }
    expect(field(2)).toBeGreaterThan(field(0))
  })
  it('plants the lead hand while shaking chalk off the other and returns to both bolts', () => {
    const { p, d, act } = startAt(8, 40)
    act('shake')
    const pose = (t: number) => climbPose(p, d.seed, t)
    const before = pose(0),
      mid = pose(p.wait / 2),
      end = pose(p.wait)
    expect(mid.hands[p.hand].y).toBe(before.hands[p.hand].y)
    expect(mid.hands[1 - p.hand].y).toBeLessThan(before.hands[1 - p.hand].y - 0.05)
    expect(mid.hands[1 - p.hand].open).toBeGreaterThan(0.5)
    for (const hand of end.hands) {
      expect(hand.y).toBeCloseTo(hand.anchor, 5)
      expect(hand.open).toBeCloseTo(0, 4)
    }
  })
  it('slides to the lower bolts without teleporting the body or replaying the previous pull', () => {
    const { p, d, step, other } = startAt(13)
    other()
    const pose = (t: number) => climbPose(p, d.seed, t)
    const before = pose(0)
    step(1100)
    expect(p.height).toBe(11)
    const falling = pose(1100),
      end = pose(p.wait)
    expect(falling.body).toBeLessThan(before.body)
    expect(falling.body).toBeGreaterThan(end.body)
    expect(end.body).toBeCloseTo(11 * rise, 4)
    expect(end.hands[p.hand].anchor).toBeCloseTo(11 * rise, 4)
    for (const hand of end.hands) expect(hand.y).toBeCloseTo(hand.anchor, 5)
    expect(climbPose(p, d.seed, 1100, true).sway).toBe(0)
  })
  it('grabs the belay line with only the slipping hand and releases it before the next reach', () => {
    const { p, d, m, step, act, other } = startAt(8)
    other()
    step(420)
    act('brace')
    const caught = climbPose(p, d.seed, m.elapsed + 230)
    const gripping = caught.hands.filter((h) => h.grab > 0.95)
    expect(gripping).toHaveLength(1)
    expect(gripping[0].open).toBeCloseTo(0)
    expect(caught.hands.filter((h) => h.y === h.anchor)).toHaveLength(1)
    const ready = climbPose(p, d.seed, p.wait)
    expect(ready.rope).toBe(0)
    expect(ready.hands.every((h) => !h.grab && h.y === h.anchor)).toBe(true)
  })
  it('gives both gloves room when passing the middle hold on a narrow phone', () => {
    const { p, d } = startAt(2)
    Object.assign(p, {
      height: 4,
      from: 2,
      left: 1,
      right: 1,
      hand: 0,
      prevHand: 1,
      above: 1,
      column: 1,
      held: 0,
      wait: 970,
    })
    const scene = new Arena({ s: { players: [] } } as unknown as Frame, 0)
    const hands = [climbArm(scene, 0), climbArm(scene, 1)]
    for (let t = 0; t <= p.wait; t += 20) {
      const pose = climbPose(p, d.seed, t)
      for (const arm of hands) arm.place(pose, 0.15, t, false)
      expect(hands[0].palm.position.distanceTo(hands[1].palm.position)).toBeGreaterThan(0.09)
    }
    scene.dispose()
  })
  it('reaches a double with a bent elbow instead of stretching the forearm to the next bolt', () => {
    const { p, d, timed } = startAt(0)
    timed()
    const scene = new Arena({ s: { players: [] } } as unknown as Frame, 0)
    for (const index of [0, 1]) {
      const arm = climbArm(scene, index)
      for (const step of [0.17, 0.497]) {
        for (let i = 0; i <= 20; i++) {
          const t = p.held + (i / 20) * (p.wait - p.held)
          const pose = climbPose(p, d.seed, t)
          arm.place(pose, step, t, false)
          const length = arm.elbow.distanceTo(arm.palm.position)
          expect(length).toBeGreaterThan(0.33)
          expect(length).toBeLessThan(0.45)
          expect(arm.palm.position.z).toBeGreaterThan(0)
          if (i === 20) expect(arm.palm.position.y + 0.078).toBeCloseTo(pose.hands[index].anchor, 4)
        }
      }
    }
    scene.dispose()
  })
  it.each([
    [320, 520],
    [390, 796],
    [568, 272],
    [1280, 672],
  ])('keeps shake and catch reachable away from the route buttons at %i × %i', (w, h) => {
    const { p, m, d, step, act, other } = startAt(8, 34)
    const controls = climbControls(0, [])
    const frame = () => ({
      w,
      h,
      time: m.elapsed,
      me: 0,
      send: act,
      event: { kind: 'sports' as const, data: d, elapsed: m.elapsed, duration: m.duration, edges: [] },
    })
    const box = climbLayout(frame())
    expect(box.shakeW).toBeGreaterThanOrEqual(44)
    expect(box.meterH).toBeGreaterThanOrEqual(44)
    expect(box.meterY + box.meterH / 2).toBeLessThan(box.base - box.button / 2)
    const tap = (x: number, y: number) => controls.pointer(frame(), { type: 'down', x, y, id: 1 })
    const recover = () => (w < 1000 ? tap(box.shakeX, box.meterY) : controls.key(frame(), 'KeyE', true))
    controls.key({ ...frame(), interrupted: true }, 'KeyE', true)
    controls.key({ ...frame(), me: -1 }, 'KeyE', true)
    expect(p.stamina).toBe(34)
    recover()
    expect(p.feedback).toBe('shake')
    step(p.wait)
    other()
    step(360)
    if (w < 1000) tap(w / 2, box.base)
    else controls.key(frame(), 'KeyE', true)
    expect(p.fall).toBe('caught')
  })
  it('responds once to a direct wall tap and ignores the empty space between desktop buttons', () => {
    const { p, act, m, d, row } = startAt(8)
    const pins = [
      { x: 410, y: 320 },
      { x: 640, y: 190 },
      { x: 870, y: 260 },
    ]
    const controls = climbControls(0, pins)
    const frame = {
      w: 1280,
      h: 672,
      me: 0,
      time: m.elapsed,
      send: act,
      event: { kind: 'sports' as const, data: d, elapsed: m.elapsed, duration: m.duration, edges: [] },
    }
    controls.pointer(frame, { type: 'down', id: 1, x: 425, y: 640 })
    expect(p.height).toBe(8)
    controls.pointer(frame, { type: 'down', id: 2, ...pins[row.steady] })
    controls.pointer(frame, { type: 'up', id: 2, ...pins[row.steady] })
    expect(p.height).toBe(9)
    expect(p.misses).toBe(0)
  })
  it.each([
    [320, 432],
    [320, 520],
    [390, 796],
    [568, 272],
    [844, 342],
    [1280, 672],
  ])('keeps the timed ring and both sets of knuckles clear of the panels at %i × %i', (w, h) => {
    const b = climbLayout({ w, h })
    const cam = new PerspectiveCamera(72, w / h, 0.015, 226)
    cam.position.set(0, 0.199, b.distance)
    cam.rotation.x = b.pitch
    cam.updateMatrixWorld()
    const project = (y: number, z: number) => ((1 - new Vector3(0, y, z).project(cam).y) * h) / 2
    if (!b.side) expect(project(2 * rise + 0.003, 0.047) - b.radius - 9).toBeGreaterThan(b.top)
    const bottom = b.high || b.side ? b.base - b.button / 2 : b.meterY - b.meterH / 2
    expect(project(-0.104, 0.083)).toBeLessThan(bottom)
    if (b.side) {
      const x = ((1 + new Vector3(-b.step, rise, 0.047).project(cam).x) * w) / 2
      expect(b.shakeX + b.shakeW / 2).toBeLessThan(x - b.radius - 9)
    }
  })
})
