import { describe, expect, it } from 'vitest'
import { Group, Raycaster, Vector3 } from 'three'
import { Game } from '../server/game'
import { resultsMarkup } from '../src/podium'
import { raceFurniture } from '../src/kart-course'
import { resetKart } from '../server/karts'
import { names } from '../shared/data'
import { dist, loop, rank, roadPoint, track, type Input } from '../shared/sim'
import { atPlaza } from './plaza'

const throttle: Input = { go: 1, steer: 0, pitch: 0, yaw: 0, seq: 1 }

function grid(seed = 654, count = 6) {
  const game = new Game(seed)
  for (const name of names) {
    game.join(name, name)
    game.input(name, { type: 'ready' })
  }
  game.input(names[0], { type: 'option', value: 'quick' })
  game.input(names[0], { type: 'start' })
  const t = game.street!, w = t.w
  atPlaza(t)
  delete w.chase
  w.stop = w.trip = 0
  t.goInside()
  for (let i = 0; i < count; i++) t.mount(i, i)
  t.step('race', 145000)
  w.trackStart = game.now
  const at = (i: number, position: number, radius: number, speed = 15) => {
    const spot = track(position, radius)
    const p = w.people[i]
    Object.assign(p, spot, { angle: spot.yaw, progress: position, speed, gate: Math.floor(10 * position / loop) })
    return p
  }
  const drive = (i = 0, input = throttle, ms = 40) => {
    game.now += ms
    t.race(i, input, ms / 1000, false)
  }
  return { t, w, game, at, drive, p: w.people[0] }
}

describe('Harbour race nights', () => {
  it('draws a course at entry, shares it on the wire and repeats it for a matching seed', () => {
    const courses = new Set<number>()
    for (let seed = 12; seed < 32; seed++) {
      const { w } = grid(seed)
      const other = grid(seed)
      expect(w.course).toBeDefined()
      expect(w.course).toBe(other.w.course)
      expect(JSON.parse(JSON.stringify(w)).course).toBe(w.course)
      courses.add(w.course!)
    }
    expect(courses.size).toBe(3)
  })
})

describe('Marshalled racing lines', () => {
  it('moves the physical barrier and gold stripe together on the rendered course', () => {
    const root = new Group(), update = raceFurniture(root)
    const { w } = grid(20, 1)
    const touches = (t: number, r: number, h: number, slope: Vector3) => {
      const q = track(t, r)
      const ray = new Raycaster(new Vector3(q.x, h, q.z), slope, 0, 3)
      return ray.intersectObjects(root.children, false)[0]?.distance
    }
    const down = new Vector3(0, -1, 0)
    const infield = new Vector3(0, 0, -1)
    w.course = 0
    update(w, 1200, true)
    root.updateMatrixWorld()
    expect(touches(73, 11, 0.45, infield)).toBeCloseTo(2.21, 1)
    expect(touches(87, 9.55, 1, down)).toBeLessThan(0.94)
    expect(touches(87, 10.7, 1, down)).toBeUndefined()
    w.course = 1
    update(w, 0, false)
    root.updateMatrixWorld()
    expect(touches(73, 11, 0.45, infield)).toBeUndefined()
    expect(touches(87, 9.55, 1, down)).toBeUndefined()
    expect(touches(79, 13.4, 1, down)).toBeLessThan(0.94)
    delete w.course
    update(w, 0, false)
    expect(touches(10, 11.8, 1, down)).toBeLessThan(0.94)
  })

  it('a soft barrier closes the inside of the first S, then the outside of the second', () => {
    const { w, at, drive } = grid(20, 1)
    w.course = 0
    const p = at(0, 72.5, 8.1)
    drive()
    expect(roadPoint(p).r).toBeGreaterThan(9)
    at(0, 86.5, 14.1)
    drive()
    expect(roadPoint(p).r).toBeLessThan(13)
  })

  it('an approach into a barrier redirects and slows the kart, without granting boost', () => {
    const { w, at, drive, game } = grid(21, 1)
    w.course = 0
    const p = at(0, 68, 8.4)
    p.circuit!.charge = 0.94
    for (let n = 0; n < 8 && !p.bumpAt; n++) drive()
    expect(p.bumpAt).toBe(game.now)
    expect(p.speed).toBeLessThan(14)
    expect(p.circuit!.charge).toBe(0)
    expect(p.circuit!.turbo).toBe(0)
  })

  it('resets into an open line even with the centre occupied in the S', () => {
    const { w, at, p, game } = grid(23, 2)
    w.course = 0
    at(0, 75, 13)
    const q = at(1, 72.9, 11)
    resetKart(w, p, game.now)
    expect(roadPoint(p).r).toBeGreaterThan(9)
    expect(dist(p, q)).toBeGreaterThan(2.45)
    expect(p.progress).toBeLessThanOrEqual(75)
  })

  it('the gold cut pays a longer burst than a blue pad, only on its narrow line', () => {
    const { w, at, drive } = grid(21, 1)
    w.course = 0
    const p = at(0, 86.9, 10.7)
    drive()
    expect(p.circuit!.turbo).toBe(0)
    at(0, 86.9, 9.55)
    drive()
    expect(p.circuit!.source).toBe('gold')
    const gold = p.circuit!.turbo - 80
    p.circuit!.turbo = 0
    at(0, 72.9, 12.6)
    drive()
    expect(p.circuit!.source).toBe('pad')
    expect(gold - (p.circuit!.turbo - 120)).toBeGreaterThan(400)
  })

  it.each(['clear', 'brake', 'bump', 'leader gone'])('slingshots from an earned draft · %s', (state) => {
    const { at, game, p, drive, w } = grid(21, 2)
    w.course = 0
    at(0, -7, 11)
    for (let n = 0; n < 11; n++) {
      at(1, p.progress + 4.8, 11)
      drive()
    }
    expect(p.circuit!.draft).toBeGreaterThan(0.65)
    expect(p.circuit!.turbo).toBe(0)
    // At 280 ms the rear tyres still overlap by 14 cm. Hold until clear.
    for (let n = 0; n < 8; n++) {
      const q = at(1, p.progress + 4.8, 11)
      if (state === 'leader gone') q.finish = 30000
      if (state === 'bump') p.bumpAt = game.now
      drive(0, { ...throttle, steer: -1, brake: state === 'brake' })
    }
    if (state === 'clear') {
      expect(p.circuit!.source).toBe('pass')
      expect(p.speed).toBeGreaterThan(17)
    } else expect(p.circuit!.turbo).toBe(0)
  })

  it('settles identical line crossings by fastest lap and gives that racer first pick', () => {
    const { w, t } = grid(22, 2)
    const [a, b] = w.people
    for (const q of [a, b]) Object.assign(q, { finish: 33000, progress: 3 * loop, gate: 30 })
    a.circuit!.split = [11000, 11000, 11000]
    b.circuit!.split = [12500, 10500, 10000]
    expect(rank(w, a)).toBe(2)
    expect(rank(w, b)).toBe(1)
    t.finish()
    expect(t.s.order[0]).toBe(names[1])
    expect(resultsMarkup(t.s, names[1])).toContain('Best lap')
  })

  it('explains a photo win in milliseconds but skips the margin for a timeout or a clear win', () => {
    const { w, t } = grid(24, 2)
    const [a, b] = w.people
    a.finish = 38321
    b.finish = 38338
    t.finish()
    expect(resultsMarkup(t.s, names[0])).toContain('17 ms')
    for (const end of [0, 42213]) {
      b.finish = end
      expect(resultsMarkup(t.s, names[0])).not.toContain(' ms')
    }
  })

  it.each([0, 1, 2])('all bot skills can finish the full field on course %i', (course) => {
    for (let skill = 0; skill < 3; skill++) {
      const { t, w, game } = grid()
      t.s.skill = skill
      w.course = course
      for (let n = 0; n < 1350 && w.people.some((q) => !q.finish); n++) {
        game.now += 50
        for (let i = 0; i < 6; i++) t.race(i, throttle, 0.05, true)
      }
      for (const q of w.people) {
        expect(q.finish).toBeGreaterThan(22000)
        expect(q.finish).toBeLessThan(66500)
        expect(q.gate).toBe(30)
        expect(q.circuit!.split.reduce((sum, ms) => sum + ms, 0)).toBe(q.finish)
      }
    }
  })
})
