import { it, expect } from 'vitest'
import { practice, stageName } from '../shared/festival/index'
import { makeFlick, readFlick, moveFlick, type Stroke, gestures } from '../shared/festival/flick'
import {
  entries,
  across,
  forward,
  groundAt,
  hitWall,
  nearby,
  surfaces,
  world,
} from '../shared/festival/park-layout'
import { gridScore, spinError, landingGuide, popOutWindow } from '../shared/festival/skater'
import skate from '../shared/festival/skate'

function park(spot = 0, dt = 20, count = 1) {
  const m = practice(63, skate.duration)
  for (const q of m.people) {
    q.bot = false
    q.active = q.i < count
  }
  const d = skate.init(m),
    p = d.riders[0],
    a = m.people[0]
  const act = (s: string) => skate.act(d, m, 0, s)
  act('spot:' + spot)
  function run(ms: number) {
    while (ms > 0) {
      const step = Math.min(ms, dt)
      m.elapsed += step
      skate.tick(d, m, step / 1000)
      ms -= step
    }
  }
  return { act, m, run, p, d, a }
}
it('routes Dry Dock to its own simulation', () => {
  expect(stageName(63)).toBe('skate')
  expect(entries).toHaveLength(11)
  for (const q of entries) expect(hitWall(q.x, q.z), q.name).toBe(false)
})
it('indexes the real banks, steps, ledges, bowls, vert, rails and side quarters', () => {
  expect(new Set(surfaces.map((q) => q.kind)).size).toBe(9)
  for (const a of surfaces)
    for (let j = 0; j <= 6; j++) {
      const d = a.start + ((a.end - a.start) * j) / 6,
        r = (a.wide * (j - 3)) / 3
      const u = world(a, d, r)
      expect(nearby(u.x, u.z)).toContain(a)
      expect(forward(a, u.x, u.z)).toBeCloseTo(d)
      expect(across(a, u.x, u.z)).toBeCloseTo(r)
    }
  expect(groundAt(-28, 53.5).h).toBeCloseTo(2.7)
  expect(groundAt(-28, 29).h).toBeCloseTo(1.19)
  expect(groundAt(-28, -20).h).toBe(0)
  expect(groundAt(-28, 3).h).toBeCloseTo(0.61)
  expect(hitWall(-12, 18)).toBe(true)
})
const flicks: [Stroke, number[][]][] = [
  [
    'pop',
    [
      [0, 1],
      [0, -1],
    ],
  ],
  ['kick', [[-1, -1]]],
  ['heel', [[0.62, -0.65]]],
  [
    'shove',
    [
      [0, 0.6],
      [-1, 0],
    ],
  ],
  ['front', [[1, 0]]],
  [
    'varial',
    [
      [0, 1],
      [-1, 0],
      [0, -1],
    ],
  ],
  [
    'hard',
    [
      [0, 1],
      [1, 0],
      [0, -1],
    ],
  ],
  [
    'tre',
    [
      [0, 1],
      [-1, 0],
      [0.7, -1],
    ],
  ],
  [
    'laser',
    [
      [0, 1],
      [1, 0],
      [-0.7, -1],
    ],
  ],
]
it.each(flicks)('reads %s without depending on the pointer event rate', (key, trace) => {
  for (const scale of [1, 1.3, 3]) {
    const a = makeFlick()
    for (const [x, y] of trace) moveFlick(a, x * scale, y * scale)
    expect(readFlick(a)).toBe(key)
  }
})
it('mirrors a tail stroke to a nose stroke', () => {
  const a = makeFlick()
  moveFlick(a, 0, -0.86)
  moveFlick(a, -0.82, 0.66)
  expect(a.tail).toBe(-1)
  expect(readFlick(a)).toBe('kick')
})
it('lets the rider cruise, brake, curve and restart on any line', () => {
  const { a, p, run, act } = park()
  a.pad.go = 1
  run(550)
  expect(p.speed).toBeGreaterThan(7)
  a.pad.go = -1
  a.pad.steer = 1
  run(980)
  expect(p.x).toBeGreaterThan(-27.9)
  expect(p.speed).toBe(0)
  const from = p.yaw
  run(240)
  expect(p.yaw).not.toBeCloseTo(from)
  for (let n = 0; n < entries.length; n++) {
    act('spot:' + n)
    expect(p.x).toBe(entries[n].x)
    expect(p.z).toBe(entries[n].z)
    run(400)
  }
  act('next')
  expect(p.reset).toEqual(0)
})
it.each(gestures)('can land a charged %s on flat concrete', (key) => {
  const { act, run, p } = park()
  Object.assign(p, { x: 10, z: 60, y: 0 })
  act('load')
  run(610)
  act('pop:' + key)
  run(190)
  expect(p.air).toBe(true)
  expect(p.y).toBeGreaterThan(0.7)
  run(760)
  expect(p.bails).toBe(0)
  expect(p.tricks).toBe(1)
  expect(p.points).toBeGreaterThan(60)
})
it('requires airtime for doubles, can recover after a bail, rewards a fresh trick more', () => {
  const { act, run, p } = park()
  Object.assign(p, { x: 10, z: 60, y: 0 })
  act('pop:kick')
  run(80)
  act('pop:kick')
  run(720)
  expect(p.bails).toBe(1)
  expect(p.points).toBe(0)
  expect(p.move).toBe('double')
  run(1100)
  for (const key of ['kick', 'kick', 'heel']) {
    act('pop:' + key)
    run(730)
  }
  expect(p.bails).toBe(1)
  expect(p.streak).toBe(3)
  expect(p.best).toBe(3)
  const bank = p.points
  act('retry')
  expect(p.points).toBe(bank)
  expect(p.streak).toBe(0)
})
it.each([
  [1, 580],
  [2, 800],
  [7, 820],
  [8, 1000],
])('grinds a real obstacle on line %i and pops off it', (line, time) => {
  for (const step of [10, 40, 75]) {
    const { act, run, a, p } = park(line, step)
    a.pad.go = 1
    act('load')
    run(time)
    act('pop:shove')
    run(779)
    expect(p.grind, entries[line].name).toBeGreaterThan(-1)
    expect(p.style).toBe('50-50')
    expect(p.y).toBeCloseTo(surfaces[p.grind].h(forward(surfaces[p.grind], p.x, p.z)))
    run(163)
    act('pop:heel')
    expect(p.air).toBe(true)
    run(970)
    expect(p.bails).toBe(0)
    expect(p.points).toBeGreaterThan(350)
    expect(p.best).toBeGreaterThanOrEqual(3)
  }
})
it.each([3, 9])('drops through the coping then goes back and forth in pipe %i', (n) => {
  const { a, p, run } = park(n)
  a.pad.go = 1
  let found = 0
  for (let j = 0; j < 500; j++) {
    run(20)
    if (p.vert) found |= p.z < (n === 3 ? -11 : -5) ? 1 : 2
    expect(p.y).toBeGreaterThanOrEqual(-0.01)
  }
  expect(p.tricks).toBeGreaterThanOrEqual(3)
  expect(p.bails).toBe(0)
  expect(found).toBe(3)
})
it('manuals bank on release and bail if held too far off balance', () => {
  const { act, p, run, a } = park()
  a.pad.go = 1
  act('tail')
  run(575)
  expect(p.manual).toBe(true)
  act('flat')
  run(50)
  expect(p.points).toBeGreaterThan(50)
  a.pad.steer = 1
  act('tail')
  run(870)
  expect(p.bails).toBe(1)
})
it('charges, grabs and spins with independent held input', () => {
  const { act, p, run, a } = park()
  Object.assign(p, { x: 10, z: 60, y: 0 })
  act('load')
  run(550)
  act('nose:shove')
  a.pad.steer = 1
  a.pad.hold = true
  run(494)
  expect(Math.abs(spinError(p))).toBeLessThan(0.49)
  expect(p.grab).toBe('Indy')
  a.pad.steer = 0
  run(459)
  expect(p.stance).toBe(-1)
  expect(p.reason).toContain('180')
  expect(p.reason).toContain('Nollie')
  expect(p.reason).toContain('Indy')
})
it('keeps 6 lines independent and ignores invalid input, spectators, locks and leavers', () => {
  const { d, act, p, m, run, a } = park(0, 65, 6)
  a.locked = true
  act('pop:heel')
  run(250)
  expect(p.air).toBe(false)
  a.locked = false
  for (const v of [
    'spot:99',
    'spot:1e0',
    'spot:NaN',
    'pop:toString',
    'pop:__proto__',
    'pop:heel:double',
    'nose:',
    'infinite',
  ])
    act(v)
  expect(p.air).toBe(false)
  expect(p.reset).toBe(0)
  for (let i = 1; i < 6; i++) skate.act(d, m, i, 'pop:kick')
  run(1280)
  expect(p.points).toBe(0)
  expect(d.riders[2].points).toBeGreaterThan(100)
  m.people[4].active = false
  run(80)
  expect(skate.rank(d, m)).toHaveLength(5)
  expect(d.riders[4]).toBeUndefined()
  expect(gridScore({ ...p, points: d.goal }, d.goal)).toBe(60)
  expect(gridScore({ ...p, points: d.goal * 2 }, d.goal)).toBe(100)
})
it('constrains a full six-rider session, including walls and mixed input', () => {
  const { d, m, run } = park(0, 74, 6)
  for (let n = 0; n < 755; n++) {
    for (const a of m.people) {
      a.pad.go = m.random() > 0.91 ? -1 : 1
      a.pad.steer = m.random() * 2 - 1
      a.pad.hold = m.random() > 0.84
      if (m.random() > 0.77)
        skate.act(
          d,
          m,
          a.i,
          ['next', 'load', 'pop:pop', 'pop:tre', 'tail', 'flat', 'nose:kick'][Math.floor(7 * m.random())],
        )
    }
    run(148)
    for (const p of Object.values(d.riders)) {
      if (
        !Number.isFinite(p.yaw + p.pitch + p.x + p.z + p.y + p.vy + p.speed + p.points) ||
        Math.abs(p.x) > 44 ||
        Math.abs(p.z) > 65 ||
        p.y < -0.01 ||
        p.y > 15
      )
        throw Error(JSON.stringify(p))
    }
  }
  expect(JSON.stringify(d).length).toBeLessThan(8600)
  for (const result of skate.rank(d, m)) expect(result.score).toBeLessThanOrEqual(100)
})

it('predicts a rail catch without changing the authoritative skater', () => {
  const { p, run, act, m, a } = park(2, 10)
  a.pad.go = 1
  act('load')
  run(800)
  const before = structuredClone(p)
  const touchdown = landingGuide(p, m.elapsed)!
  expect(p).toEqual(before)
  expect(touchdown.rail).toBe('Flat bar')
  act('pop:pop')
  a.pad.go = 0
  run(touchdown.ms)
  expect(p.style).toBe('50-50')
  expect(p.x).toBeCloseTo(touchdown.x)
  expect(p.z).toBeCloseTo(touchdown.z)
})
it('can push up a steep bank from rest or roll back down when coasting', () => {
  for (const go of [0, 1]) {
    const { p, a, run } = park(9)
    p.z = 3.44
    p.y = groundAt(p.x, p.z).h
    p.speed = 0
    a.pad.go = go
    run(870)
    expect(p.speed).toBeGreaterThan(0.9)
    expect(go ? p.z < 3.44 : p.z > 3.44).toBe(true)
  }
})

it('accelerates during a planted push and stops kicking when the rider coasts or loads up', () => {
  const { p, a, run, act } = park()
  Object.assign(p, { x: 10, z: 60, speed: 4, y: 0 })
  a.pad.go = 1
  run(80)
  const windup = p.speed
  run(230)
  const kick = p.speed - windup
  run(230)
  expect(kick).toBeGreaterThan(1.6)
  expect(p.speed - kick - windup).toBeLessThan(0.24)
  a.pad.go = 0
  run(900)
  const coast = p.speed
  act('load')
  run(300)
  a.pad.go = 1
  run(900)
  expect(p.speed).toBeLessThan(coast)
})

it.each([10, 40, 75])('rewards a timed pump through the halfpipe transition, %i ms', (dt) => {
  const heights = [false, true].map((timed) => {
    const { a, p, run } = park(3, dt)
    // Enter the bottom from the same wall with the same momentum.
    Object.assign(p, { z: -13.9, speed: 10 })
    p.y = groundAt(p.x, p.z).h
    a.pad.go = 1
    run(80)
    if (timed) a.pad.go = 0
    run(120)
    a.pad.go = 1
    let height = 0
    for (let n = 0; n < 72; n++) {
      run(20)
      height = Math.max(p.y, height)
    }
    expect(p.bails).toBe(0)
    return height
  })
  expect(heights[1]).toBeGreaterThan(heights[0] + 0.12)
})

it('pays for pulling out of a grab before touchdown and absorbs a heavy landing', () => {
  const attempt = (release: boolean) => {
    const { p, a, run, act } = park()
    Object.assign(p, { x: 10, z: 60, y: 0 })
    act('load')
    run(540)
    act('pop:kick')
    a.pad.hold = true
    run(681)
    if (release) a.pad.hold = false
    run(231)
    expect(p.bails).toBe(0)
    expect(p.reason).toContain('Indy')
    return p
  }
  const held = attempt(false)
  const released = attempt(true)
  expect(released.points).toBeGreaterThan(held.points)
  expect(released.speed).toBeGreaterThan(held.speed)
})

it('keeps a committed rail stance until the pop and releases the locked leg when airborne', () => {
  const { p, a, run, act } = park(2)
  a.pad.go = 1
  act('load')
  run(800)
  act('pop:pop')
  a.pad.hold = true
  run(780)
  expect(p.style).toBe('Nosegrind')
  expect(p.grind).toBeGreaterThanOrEqual(0)
  a.pad.hold = false
  run(72)
  act('pop:heel')
  expect(p.air).toBe(true)
  expect(p.pitch).toBeLessThan(-0.18)
  run(240)
  expect(p.pitch).toBeGreaterThan(0)
  run(670)
  expect(p.bails).toBe(0)
})

it('drops invalid controller axes before they can corrupt shared rider snapshots', () => {
  const { p, a, run } = park()
  a.pad.go = Infinity
  a.pad.steer = NaN
  run(120)
  expect(Number.isFinite(p.x + p.z + p.y + p.yaw + p.speed)).toBe(true)
  expect(p.speed).toBeLessThan(6.4)
})

it('buffers a single late flick for the next pop and allows an interruption to discard it', () => {
  for (const interrupt of [false, true]) {
    const { p, a, run, act } = park()
    Object.assign(p, { x: 10, z: 60, y: 0 })
    act('pop:kick')
    run(550)
    act('pop:shove')
    act('pop:laser')
    expect(p.move).toBe('kick')
    a.locked = interrupt
    run(224)
    expect(p.air).toBe(!interrupt)
    expect(p.move).toBe(interrupt ? 'kick' : 'shove')
    a.locked = false
    run(760)
    expect(p.tricks).toBe(interrupt ? 1 : 2)
    expect(p.bails).toBe(0)
  }
})

it('rolls out after a boardslide without snapping from sideways to straight', () => {
  const { p, a, run, act } = park(2)
  a.pad.go = 1
  act('load')
  run(800)
  act('pop:pop')
  run(620)
  a.pad.steer = 1
  run(160)
  expect(p.style).toBe('Boardslide')
  a.pad.steer = 0
  run(145)
  act('pop:pop')
  expect(Math.abs(p.exit)).toBeGreaterThan(1.25)
  run(240)
  expect(Math.abs(p.exit)).toBeLessThan(0.075)
})

it('blends out angular momentum after releasing a spin and can still catch a 180', () => {
  const { p, a, run, act } = park()
  Object.assign(p, { x: 10, z: 60, y: 0 })
  act('load')
  run(541)
  act('pop:kick')
  a.pad.steer = 1
  run(401)
  const before = p.spin
  a.pad.steer = 0
  run(42)
  expect(p.spin).toBeGreaterThan(before + 0.121)
  run(510)
  expect(p.stance).toBe(-1)
  expect(p.bails).toBe(0)
})

it('pays more for a stable grind than the same distance hanging off the edge', () => {
  const bank = (lean: number) => {
    const { p, a, run, act } = park(2)
    a.pad.go = 1
    act('load')
    run(800)
    act('pop:shove')
    run(782)
    a.pad.steer = lean
    run(269)
    expect(p.style).toBe('50-50')
    act('pop:heel')
    expect(p.bails).toBe(0)
    return p.bank
  }
  expect(bank(0)).toBeGreaterThan(bank(1))
})

it('gives remote skaters a detached view of the current line and buffered input', () => {
  const { p, d, run, act } = park()
  Object.assign(p, { x: 10, z: 60, y: 0 })
  act('pop:kick')
  run(550)
  act('pop:shove')
  const remote = skate.view?.(d, 2) ?? d
  remote.riders[0].past.push('Late flip')
  remote.riders[0].buffer!.nose = true
  expect(p.past).toEqual([])
  expect(p.buffer?.nose).toBe(false)
})

// Compare simple held/repeated inputs with a rider deliberately mixing lines.
function repeated(spot: number, keys: string[], hold = false) {
  const { act, run, a, p } = park(spot, 40)
  a.pad.go = 1
  a.pad.hold = hold
  for (let j = 0; j < 87; j++) {
    if (keys.length) act('pop:' + keys[j % keys.length])
    run(1280)
  }
  return p
}
it('cannot pass by holding grab in the pipe and repeating Ollie all night', () => {
  const p = repeated(3, ['pop'], true)
  expect(p.points).toBeLessThan(1800)
})
it('asks for more than alternating the same two flat flips to take gold', () => {
  const p = repeated(0, ['kick', 'heel'])
  expect(p.points).toBeLessThan(2500)
  expect(repeated(3, ['kick', 'heel', 'shove', 'front', 'pop', 'varial']).points).toBeGreaterThan(3750)
})
it('keeps a stationary player from banking an infinite line of flat tricks', () => {
  const { run, act, p, a } = park()
  Object.assign(p, { x: 10, z: 60, speed: 0, y: 0 })
  a.pad.go = 0
  for (let j = 0; j < 60; j++) {
    act('pop:' + ['pop', 'front', 'shove', 'kick', 'heel'][j % 5])
    run(780)
  }
  expect(p.speed).toBeLessThan(1)
  expect(p.best).toBeLessThanOrEqual(1)
  expect(p.points).toBeLessThan(300)
})

it.each([10, 40, 75])('can flick out of an Ollie without resetting the jump, %i ms', (dt) => {
  const { act, p, run } = park(0, dt)
  Object.assign(p, { x: 10, z: 60, y: 0 })
  act('load')
  run(540)
  act('nose:pop')
  run(260)
  const { takeoff, y, vy } = p
  act('pop:varial')
  expect(p.move).toBe('varial')
  expect(p.nose).toBe(true)
  expect([p.takeoff, p.y, p.vy]).toEqual([takeoff, y, vy])
  run(680)
  expect(p.bails).toBe(0)
  expect(p.tricks).toBe(1)
  expect(p.reason).toMatch(/late/i)
  expect(p.points).toBeGreaterThan(250)
})

it('makes a late flick risk the line when a low Ollie leaves too little time', () => {
  const { act, p, run } = park()
  Object.assign(p, { x: 10, z: 60, y: 0 })
  act('pop:pop')
  run(260)
  act('pop:varial')
  run(460)
  expect(p.points).toBe(0)
  expect(p.bails).toBe(1)
  expect(p.reason).toMatch(/earlier|more pop/i)
})

it('protects a caught board against a late flick and still allows a single buffered trick', () => {
  const { act, a, p, run } = park()
  Object.assign(p, { x: 10, z: 60, y: 0 })
  act('pop:pop')
  a.pad.hold = true
  run(244)
  act('pop:heel')
  expect(p.move).toBe('pop')
  a.pad.hold = false
  run(310)
  act('pop:shove')
  run(240)
  expect(p.move).toBe('shove')
  expect(p.air).toBe(true)
  expect(p.bails).toBe(0)
})

it('counts a clean stair clearance only across both edges of the set', () => {
  const attempt = (yaw: number) => {
    const { act, p, run } = park()
    Object.assign(p, { x: -28, z: 30, y: 1.19, yaw, speed: 8 })
    act('pop:kick')
    run(920)
    expect(p.air).toBe(false)
    expect(p.bails).toBe(0)
    return p
  }
  const across = attempt(0)
  const side = attempt(Math.PI / 2)
  expect(across.points).toBeGreaterThan(side.points + 100)
  expect(across.reason).toContain('Seven stair')
  expect(across.visits).toHaveLength(1)
  expect(side.visits).toEqual([])
})

it('recognises the dock gap when the wheels land on the high receiving bank', () => {
  const { act, p, run } = park()
  Object.assign(p, { x: 28, z: 28.5, y: 1.2, yaw: 0, speed: 6.7 })
  act('pop:kick')
  run(690)
  expect(p.z).toBeLessThan(25.1)
  expect(p.y).toBeGreaterThan(0.9)
  expect(p.air).toBe(false)
  expect(p.reason).toContain('Dock gap')
  expect(p.visits).toHaveLength(1)
})

it('keeps the line alive while balancing a manual begun just before the combo timer ran out', () => {
  const { act, p, run } = park()
  Object.assign(p, { x: 10, z: 60, y: 0, speed: 4.6 })
  act('pop:kick')
  run(3720)
  expect(p.streak).toBe(1)
  act('tail')
  run(920)
  expect(p.manual).toBe(true)
  expect(p.bails).toBe(0)
  act('flat')
  run(40)
  expect(p.streak).toBe(2)
  expect(p.combo).toEqual(['Kickflip', 'Manual'])
  act('pop:shove')
  run(730)
  expect(p.streak).toBe(3)
})

it('does not pay out for tapping Manual repeatedly for a fraction of a second', () => {
  const { act, p, run } = park()
  Object.assign(p, { x: 10, z: 60, y: 0, speed: 11.7 })
  for (let i = 0; i < 6; i++) {
    act('tail')
    run(70)
    act('flat')
    run(40)
  }
  expect(p.tricks).toBe(0)
  expect(p.points).toBe(0)
})

it.each([
  ['shove', 1, 'Bigspin'],
  ['front', -1, 'Bigspin'],
  ['varial', 1, 'Big flip'],
  ['hard', -1, 'Big flip'],
] as const)('matches body rotation to a %s to earn the compound trick', (key, steer, trick) => {
  const attempt = (turn: number) => {
    const { act, a, p, run } = park()
    Object.assign(p, { x: 10, z: 60, y: 0 })
    act('load')
    run(550)
    act('pop:' + key)
    a.pad.steer = turn
    run(415)
    a.pad.steer = 0
    run(500)
    expect(p.stance).toBe(-1)
    expect(p.bails).toBe(0)
    return p
  }
  const linked = attempt(steer)
  const counter = attempt(-steer)
  expect(linked.reason).toContain(trick)
  expect(counter.reason).not.toContain(trick)
  expect(linked.points).toBeGreaterThan(counter.points)
})

it('rewards a switch takeoff without treating every repeat as a new trick', () => {
  const jump = (stance: number) => {
    const { act, p, run } = park()
    Object.assign(p, { x: 10, z: 60, y: 0, stance })
    act('pop:kick')
    run(710)
    return p
  }
  const regular = jump(1)
  const switched = jump(-1)
  expect(switched.reason).toContain('Switch')
  expect(switched.points).toBeGreaterThan(regular.points)
  expect(switched.past).toEqual(regular.past)
})

it('cannot use retry to take gold by looping four uncharged keys in one place', () => {
  const { act, p, run } = park(1, 75)
  for (let i = 0; i < 90; i++) {
    act('retry')
    act('pop:' + ['kick', 'heel', 'hard', 'tre'][i % 4])
    run(1220)
  }
  expect(p.best).toBe(1)
  expect(p.points).toBeLessThan(2500)
})

function catchBar(offset: number, dt = 20) {
  const ride = park(2, dt)
  const { act, a, p, run } = ride
  p.x += offset
  act('load')
  run(900)
  act('pop:pop')
  a.pad.hold = true
  run(800)
  expect(p.style).toBe('Nosegrind')
  a.pad.hold = false
  return ride
}

it('treats holding Grab to lock onto a bar as a rail entry and plants the front truck', () => {
  const { p } = catchBar(0.28)
  expect(p.reason).not.toContain('Late release')
  expect(p.x).toBeCloseTo(-28, 3)
  expect(p.balance).toBeGreaterThan(0.1)
})

it.each([-1, 1])('makes an off-centre catch recoverable by leaning opposite the miss, side %i', (side) => {
  for (const dt of [10, 40, 75]) {
    for (const correct of [false, true]) {
      const { p, a, run } = catchBar(0.66 * side, dt)
      expect(p.balance * side).toBeGreaterThan(0.38)
      if (correct) a.pad.steer = -side
      run(330)
      a.pad.steer = 0
      run(980)
      expect(p.bails).toBe(correct ? 0 : 1)
      if (correct) {
        expect(p.streak).toBeGreaterThanOrEqual(2)
        expect(p.visits).toHaveLength(1)
      } else {
        expect(p.reason).toMatch(/balance/i)
        expect(p.visits).toEqual([])
        expect(p.streak).toBe(0)
      }
    }
  }
})

it.each([
  [1, 'Noseslide'],
  [-1, 'Tailslide'],
] as const)('sets a %s end slide by turning across a bar and committing one foot', (go, name) => {
  const { act, p, a, run } = park(2)
  act('load')
  run(900)
  act('pop:pop')
  run(530)
  a.pad.hold = true
  a.pad.steer = 1
  a.pad.go = go
  run(260)
  expect(p.style).toBe(name)
  expect(Math.abs(p.slide)).toBeCloseTo(Math.PI / 2)
  a.pad.steer = a.pad.go = 0
  a.pad.hold = false
  run(200)
  expect((p.x + 28) * go).toBeCloseTo(-0.4, 1)
  expect(p.grind).toBeGreaterThanOrEqual(0)
  act('pop:heel')
  expect(p.past[0]).toBe(name)
  run(900)
  expect(p.bails).toBe(0)
  expect(p.best).toBeGreaterThanOrEqual(3)
})

it('scores a balanced pop out towards the end of the rail only after landing the exit trick', () => {
  const attempt = (bail: boolean) => {
    const { p, a, run, act } = catchBar(0)
    run(850)
    expect(p.grind).toBeGreaterThanOrEqual(0)
    act('pop:heel')
    const bank = p.points
    if (bail) a.pad.steer = 1
    run(920)
    return { p, bank }
  }
  const success = attempt(false)
  const miss = attempt(true)
  expect(success.bank).toBe(miss.bank)
  expect(success.p.reason).toMatch(/pop out/i)
  expect(success.p.streak).toBe(3)
  expect(miss.p.bails).toBe(1)
  expect(miss.p.points).toBe(miss.bank)
  expect(miss.p.streak).toBe(0)
})

it.each([20, 40, 50])(
  'lets a player follow the Picnic box lesson with a thumb flick after the cue (%i ms ticks)',
  (dt) => {
    const { p, m, a, act, run } = park(1, dt)
    run(40)
    act('load')
    while (m.elapsed < 3000 && landingGuide(p, m.elapsed)?.rail !== 'Picnic box') run(dt)
    expect(m.elapsed).toBeLessThan(3000)
    run(320)
    act('pop:kick')
    while (m.elapsed < 5000 && p.air) run(dt)
    expect(p.style).toBe('50-50')
    while (m.elapsed < 6000 && p.grind >= 0 && !popOutWindow(p)) {
      a.pad.steer = Math.abs(p.balance) > 0.2 ? -Math.sign(p.balance) : 0
      run(dt)
    }
    expect(popOutWindow(p)).toBe(true)
    a.pad.steer = 0
    // Read the cue, sweep the gesture, then deliver the tip on the next tick.
    run(320)
    expect(p.grind).toBeGreaterThanOrEqual(0)
    act('pop:heel')
    run(1200)
    expect(p.combo).toEqual(['Kickflip', '50-50', 'Heelflip'])
    expect(p.reason).toMatch(/pop out/i)
    expect(p.bails).toBe(0)
  },
)

it('marks a blocked landing and never scores a trick that hits the fence', () => {
  const { p, m, act, run } = park()
  Object.assign(p, { x: 10, z: 61, y: 0, yaw: Math.PI, speed: 8 })
  act('load')
  const guide = landingGuide(p, m.elapsed)
  expect(guide?.blocked).toBe(true)
  act('pop:kick')
  run(880)
  expect(p.bails).toBe(1)
  expect(p.points).toBe(0)
  expect(p.reason).toMatch(/barrier|wall/i)
  run(1050)
  expect(p.z).toBeLessThan(61)
})
