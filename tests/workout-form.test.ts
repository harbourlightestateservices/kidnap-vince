import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import workout, {
  activeTime,
  bell,
  benchRest,
  flight,
  liftSide,
  press,
  rowRest,
  setTime,
  target,
  throwCycle,
  type Plan,
} from '../shared/festival/workout'

function session(plan: Plan, seed = 12) {
  const room = practice(52, workout.duration, seed)
  room.people.forEach((a) => {
    a.active = a.i === 0
    a.bot = false
  })
  const d = workout.init(room)
  const p = d.players[0]
  const act = (cmd: string) => workout.act(d, room, 0, cmd)
  act('pick:' + plan)
  workout.tick(d, room, 0.04)
  const tick = (ms: number) => {
    room.elapsed += ms
    return workout.tick(d, room, ms / 1000)
  }
  const advance = (ms: number) => {
    while (ms > 0) {
      tick(Math.min(40, ms))
      ms -= 40
    }
  }
  if (d.set === 0) advance(bell(d) + 100)
  const rating = () => workout.rank(d, room)[0]
  return { p, d, room, act, tick, advance, rating }
}

describe('Iron Gull form', () => {
  it.each([
    [190, 200, 0],
    [740, 520, 0],
    [410, 460, 1],
  ])('times both follow-ups (%i, %i ms) without withholding ordinary combo credit', (jab, cross, stars) => {
    const { act, advance, p, rating } = session('box')
    act('box:0:A')
    advance(jab)
    act('box:0:D')
    advance(cross)
    act('box:0:S')
    expect(rating().score).toBe(5)
    expect(p.form?.[0]).toBe(stars)
  })

  it('requires full combos for extra work past the cap, even after a missed follow-up', () => {
    const { act, advance, p } = session('box')
    const s = p.station!
    if (s.type !== 'box') throw Error('Expected boxing')
    p.points[0] = 25
    s.count = 5
    act('box:0:A')
    advance(420)
    act('box:0:A')
    expect(p.points[0]).toBe(25)
    expect(p.extra).toBe(0)
    expect(p.form?.[0]).toBe(0)
    advance(540)
    for (const move of 'ADS') {
      act('box:0:' + move)
      advance(450)
    }
    expect(p.extra).toBe(5)
    expect(p.form?.[0]).toBe(1)
  })

  it('resets a failed combo on the Pro circuit without converting slow combos into points', () => {
    const { act, advance, p, rating } = session('pro')
    expect(p.station?.type).toBe('box')
    for (const move of 'ADS') {
      act('box:0:' + move)
      advance(740)
    }
    expect(p.total).toBe(1)
    expect(rating().score).toBe(0)
    const s = p.station!
    if (s.type !== 'box') throw Error('Expected boxing')
    act('box:0:' + s.cue[0])
    advance(420)
    act('box:0:' + (s.cue[1] === 'D' ? 'A' : 'D'))
    expect(p.misses).toBe(1)
    expect(rating().score).toBe(0)
    expect(p.form?.[0]).toBe(0)
  })

  it('rewards a centred press, lets a Pro correct a leaning bar at the top, and records slip height', () => {
    const { p } = session('bench')
    const s = p.station!
    if (s.type !== 'bench') throw Error('Expected bench')
    Object.assign(s, { height: 0.99, lean: 0.42 })
    press(p, s, 0, 25, 0.04, -1, 0)
    expect(p.points[0]).toBe(5)
    expect(p.form?.[0]).toBe(0)
    p.plan = 'pro'
    Object.assign(s, { height: 0.99, lean: 0.52 })
    press(p, s, 0, 25 + benchRest, 0.04, -1, 0)
    expect(s.height).toBe(1)
    expect(s.count).toBe(1)
    for (let t = 700; t < 990 && s.height; t += 40) press(p, s, 0, t, 0.04, -1, 0)
    expect(s.count).toBe(2)
    expect(p.form?.[0]).toBe(1)
    Object.assign(s, { height: 0.71, lean: 0.99 })
    press(p, s, 0, 1990, 0.04, 1, 0)
    expect(s.slip).toBe(true)
    expect(s.endHeight).toBeGreaterThan(0.7)
    expect(s.endLean).toBeGreaterThanOrEqual(1)
    expect(p.form?.[0]).toBe(1)
  })

  it('earns an earlier catch with two gold pulls and loses it on a weak stroke', () => {
    const { act, p, advance } = session('row')
    const s = p.station!
    if (s.type !== 'row') throw Error('Expected rowing')
    for (let j = 0; j < 2; j++) {
      if (j) advance(rowRest)
      act('row:0:pull')
      advance(s.target)
      act('row:0:release')
    }
    advance(600)
    act('row:0:pull')
    expect(s.held).toBeGreaterThan(0)
    expect(p.form?.[0]).toBe(2)
    advance(150)
    act('row:0:release')
    advance(600)
    act('row:0:pull')
    expect(s.held).toBe(-1)
    expect(p.points[0]).toBe(10)
  })

  it.each([
    [0, 1, 2],
    [135, 1, 2],
    [136, 0, 1],
    [198, 0, 1],
  ])('gives only the central circle a fast rebound at an offset of %i mm', (dx, stars, throws) => {
    const { p, d, act, advance } = session('wall')
    const spot = target(d.seed, 0, 100 + flight)
    act('wall:0:' + (spot.x + dx) + ':' + spot.y)
    advance(throwCycle - 100)
    expect(p.points[0]).toBe(5)
    act('wall:0:0:0')
    expect(p.station).toMatchObject({ throws })
    expect(p.form?.[0]).toBe(stars)
  })

  it('keeps the sets independent and resumes an older snapshot without form fields', () => {
    const { act, p, d, advance } = session('wall')
    delete p.form
    const spot = target(d.seed, 0, 100 + flight)
    act('wall:0:' + spot.x + ':' + spot.y)
    advance(setTime)
    expect(p.form).toEqual([1, 0, 0, 0])
    expect(p.points).toEqual([5, 0, 0, 0])
    act('wall:0:0:0')
    expect(p.station).toMatchObject({ type: 'wall', throws: 0 })
  })

  it.each([16, 40, 75])('reaches 90 on Pro through human-paced inputs at %i ms ticks', (ms) => {
    for (const seed of [7, 91, 8192]) {
      const { act, p, d, room, tick, rating } = session('pro', seed)
      expect(p.plan).toBe('pro')
      let read = 0
      while (room.elapsed < room.duration) {
        const s = p.station
        const t = room.elapsed - bell(d)
        if (s && t >= 100 && t < activeTime) {
          if (s.type === 'box' && t >= s.ready + 220) act('box:0:' + s.cue[s.step])
          if (s.type === 'bench' && room.elapsed >= read) {
            room.people[0].pad.steer = liftSide(s, d.set, t)
            read = room.elapsed + 220
          }
          if (s.type === 'row') {
            if (s.held < 0 && t >= s.at + 850) act('row:2:pull')
            else if (s.held >= 0 && t - s.held >= s.target - 26) act('row:2:release')
          }
          if (s.type === 'wall' && t > s.at + throwCycle + 210) {
            const spot = target(d.seed, d.set, t + flight)
            act('wall:3:' + (spot.x + 51) + ':' + spot.y)
          }
        }
        if (tick(ms)) break
      }
      expect(rating().score, JSON.stringify(p)).toBeGreaterThanOrEqual(90)
      expect(rating().detail).toContain('Pro')
      expect(p.form?.every((n) => n >= 3)).toBe(true)
      expect(p.points.every((v) => v <= 25)).toBe(true)
    }
  })
})
