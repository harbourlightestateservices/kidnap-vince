import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import bumper, { hull, incoming, pad, post, radius, sliding } from '../shared/festival/bumper'

function meet(count = 2, seed = 531) {
  const m = practice(15, bumper.duration, seed)
  m.people.forEach((p, i) => {
    p.active = i < count
    p.bot = false
  })
  const d = bumper.init(m)
  const tick = (ms: number, step = 50) => {
    while (ms > 0) {
      const chunk = Math.min(step, ms)
      m.elapsed += chunk
      ms -= chunk
      if (bumper.tick(d, m, chunk / 1000)) return true
    }
  }
  return { d, m, tick }
}

describe('Bumper Basin lanes', () => {
  it.each([1, 2, 3, 4, 5, 6])('accounts for every driver in a split crew of %i', (count) => {
    const seats = [4, 1, 5, 3, 0, 2].slice(0, count)
    const m = practice(15, bumper.duration, 4375 + count)
    for (const p of m.people) p.active = seats.includes(p.i)
    const d = bumper.init(m)
    while (m.elapsed < m.duration) {
      m.elapsed += 50
      if (bumper.tick(d, m, 0.05)) break
    }
    const rows = bumper.rank(d, m)
    expect(m.elapsed).toBeLessThan(m.duration)
    expect(rows.map((r) => r.i)).toEqual([d.winner, ...d.out.slice().reverse()])
    expect(new Set(rows.map((r) => r.i))).toEqual(new Set(seats))
    expect(d.cars.filter((q) => q.hp > 0)).toHaveLength(1)
    expect(d.out.every((i) => d.cars[i].hp === 0 && d.cars[i].outAt)).toBe(true)
  })

  it('retains real knockouts and drops inactive seats after a raid interrupts the final duel', () => {
    const { d, m, tick } = meet(4)
    d.out = [3, 1]
    Object.assign(d.cars[3], { hp: 0, outAt: 3000 })
    Object.assign(d.cars[1], { hp: 0, outAt: 5320 })
    m.elapsed = 5800
    m.people[3].active = m.people[0].active = false
    tick(50)
    expect(d.winner).toBe(2)
    expect(bumper.view!(d, -1).out).toEqual([1])
    expect(bumper.rank(d, m).map((r) => r.i)).toEqual([2, 1])
  })

  it('never broadcasts a captured champion during the victory lap', () => {
    const { d, m, tick } = meet()
    d.cars[1].hp = 0
    d.out = [1]
    tick(50)
    expect(d.winner).toBe(0)
    m.people[0].active = false
    expect(tick(50)).toBe(true)
    expect(bumper.view!(d, -1).winner).toBe(-1)
    expect(bumper.rank(d, m).map((r) => r.i)).toEqual([1])
  })

  it('draws a stationary, orbiting or sliding trio with usable recharge lanes and clear spawns', () => {
    const routes = new Set<string>()
    for (let n = 2; n <= 6; n++) {
      for (let seed = 11; seed <= 23; seed++) {
        const { d } = meet(n, seed)
        const view = bumper.view!(d, -1)
        for (let j = 0; j < 3; j++) {
          const start = post(d, j, 0)
          for (const q of d.cars.filter((q) => q.hp))
            expect(Math.hypot(start.x - q.x, start.z - q.z)).toBeGreaterThan(start.r + hull + 0.25)
          const later = post(d, j, 11100)
          const moved = Math.hypot(start.x - later.x, start.z - later.z)
          const radial = Math.abs(Math.hypot(later.x, later.z) - Math.hypot(start.x, start.z))
          routes.add(moved < 0.1 ? 'fixed' : radial < 0.1 ? 'orbital' : 'sliding')
        }
        for (const t of [0, 5600, 20200, 29000, 33000, 35100]) {
          const rail = radius(d, t)
          const posts = [0, 1, 2].map((j) => post(view, j, t))
          for (const [j, pole] of posts.entries()) {
            expect(pole).toEqual(post(d, j, t))
            expect(Math.hypot(pole.x, pole.z) + pole.r + 2 * hull).toBeLessThan(rail)
            const charge = pad(view, j, t)
            expect(Math.hypot(charge.x, charge.z) + hull).toBeLessThan(rail)
            for (const p of posts)
              expect(Math.hypot(charge.x - p.x, charge.z - p.z)).toBeGreaterThan(hull + p.r)
          }
        }
      }
    }
    expect(routes).toEqual(new Set(['fixed', 'orbital', 'sliding']))
  })

  it('lets a moving bumper carry a stationary kart without taking a life', () => {
    const { d, m, tick } = meet()
    d.layout = 1
    m.elapsed = 7600
    const p = post(d, 0, m.elapsed)
    const to = post(d, 0, m.elapsed + 80)
    const heading = Math.atan2(to.x - p.x, to.z - p.z)
    const q = d.cars[0]
    Object.assign(q, {
      x: p.x + (p.r + hull) * Math.sin(heading),
      z: p.z + (p.r + hull) * Math.cos(heading),
    })
    Object.assign(d.cars[1], { x: 0, z: 0 })
    tick(25)
    expect(q.vx * Math.sin(heading) + q.vz * Math.cos(heading)).toBeGreaterThan(0.42)
    expect(q.hp).toBe(3)
  })

  it('drops an arrested threat from public proximity cues without scoring a knockout', () => {
    const { d, m, tick } = meet(3)
    Object.assign(d.cars[0], { x: 0, z: 2.25, yaw: 0 })
    Object.assign(d.cars[1], { x: 0, z: -2.25, yaw: Math.PI, vz: 7 })
    expect(incoming(d, 0, 0)?.seat).toBe(1)
    m.people[1].active = false
    tick(50)
    expect(incoming(bumper.view!(d, 0), 0, m.elapsed)).toBeUndefined()
    expect(d.out).toEqual([])
    expect(bumper.rank(d, m).map((r) => r.i)).not.toContain(1)
  })
})

describe('Brake turns and breakaways', () => {
  it('steers a recovering bot to an open pad instead of pushing an opponent during the shield', () => {
    const { d, m, tick } = meet()
    m.elapsed = 5300
    m.random = () => 0.99
    m.people[0].bot = true
    d.layout = 0
    d.phase = -0.455 - Math.PI / 3
    d.pads = [0, 10000, 10000]
    const [a, b] = d.cars
    Object.assign(a, { x: 0, z: 0, yaw: 0, hurt: 4930, hp: 2, ready: 8270 })
    Object.assign(b, { x: 0, z: 3.1, yaw: Math.PI })
    tick(530)
    expect(a.z).toBeLessThan(-1.3)
    expect(Math.abs(a.x)).toBeLessThan(0.3)
    tick(530)
    expect(a.ready).toBeLessThanOrEqual(m.elapsed)
    expect(d.pads[0]).toBeGreaterThan(m.elapsed)
  })

  it('brakes without attacking and clears the slide on a freeze', () => {
    const { d, m, tick } = meet()
    Object.assign(d.cars[0], { x: 0, z: 1.1, yaw: 0, vz: -6 })
    Object.assign(d.cars[1], { x: 0, z: -1.1, yaw: Math.PI })
    Object.assign(m.people[0].pad, { steer: 1, go: -1 })
    tick(75)
    expect(d.cars[1].hp).toBe(3)
    Object.assign(d.cars[0], { x: 0, z: 2.5, yaw: 0, vz: -6 })
    tick(80)
    expect(sliding(d.cars[0], m.elapsed)).toBe(true)
    m.people[0].locked = true
    tick(25)
    expect(sliding(d.cars[0], m.elapsed)).toBe(false)
  })

  it('forgets a bot reverse command when its driver returns and relinquishes control again', () => {
    const { d, m, tick } = meet()
    m.elapsed = 2100
    const [a, b] = d.cars
    Object.assign(a, { x: 0, z: 1.4, yaw: 0 })
    Object.assign(b, { x: 0, z: -4.6, yaw: Math.PI })
    Object.assign(d.engine!.brain[0], { reverse: true, x: 0, z: -1, rethink: 2900 })
    tick(50)
    m.people[0].bot = true
    tick(210)
    expect(a.z).toBeLessThan(1.4)
  })

  it('warns about a real rear ram without suggesting a front brace', () => {
    const { d } = meet()
    Object.assign(d.cars[0], { x: 0, z: -1, yaw: 0 })
    Object.assign(d.cars[1], { x: 0, z: 3, yaw: 0, vz: -7 })
    expect(incoming(d, 0, 0)).toBeUndefined()
    expect(incoming(d, 0, 0, true)).toMatchObject({ seat: 1, bearing: 'rear' })
    d.cars[1].slide = 320
    expect(incoming(d, 0, 0, true)).toBeUndefined()
  })

  it.each([16, 50, 79])(
    'holds momentum through a brake turn and boosts along the new heading at %i ms',
    (step) => {
      for (const side of [-1, 1]) {
        const { d, m, tick } = meet()
        const q = d.cars[0]
        Object.assign(q, { x: 0, z: 1, yaw: 0, vz: -6 })
        Object.assign(d.cars[1], { x: 0, z: 5.8 })
        Object.assign(m.people[0].pad, { steer: side, go: -1 })
        tick(275, step)
        expect(sliding(q, m.elapsed)).toBe(true)
        expect(q.yaw * side).toBeGreaterThan(1.03)
        expect(q.z).toBeLessThan(0.2)
        expect(q.ready).toBe(0)
        expect(q.hits).toBe(0)
        const before = JSON.stringify(d)
        bumper.tick(d, m, 0)
        expect(JSON.stringify(d)).toBe(before)
        bumper.act(d, m, 0, 'boost')
        expect(sliding(q, m.elapsed)).toBe(false)
        expect(q.vx * side).toBeGreaterThan(9.5)
        expect(q.vx * Math.cos(q.yaw) + q.vz * Math.sin(q.yaw)).toBeCloseTo(0, 5)
      }
    },
  )

  it.each([0, 1, 2])('reopens a real gap after a locked head-on at skill %i', (level) => {
    const { d, m, tick } = meet()
    m.difficulty = level
    m.elapsed = 4000
    const [a, b] = d.cars
    Object.assign(a, { x: 0, z: hull, yaw: 0 })
    Object.assign(b, { x: 0, z: -hull, yaw: Math.PI })
    m.people[0].bot = m.people[1].bot = true
    let separation = 0
    for (let k = 0; k < 60; k++) {
      tick(50)
      separation = Math.max(separation, Math.hypot(a.x - b.x, a.z - b.z))
    }
    expect(separation).toBeGreaterThan(3.15)
  })
})
