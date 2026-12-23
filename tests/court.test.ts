import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import court, { type CourtState } from '../shared/festival/court'
import { setup } from './city-helper'
import { names } from '../shared/data'
import { place } from '../shared/city'
import { stateFor } from '../server/festival/index'
import { SceneReader, SceneWriter } from '../shared/scene-stream'
import { ballPoint, reboundRead } from '../shared/festival/court-ball'
import {
  canBlock,
  canSteal,
  captain,
  charge,
  dist,
  height,
  passLane,
  receiver,
  rim,
  roster,
  shotClock,
  target,
  team,
  windowMs,
  windup,
} from '../shared/festival/court-rules'

function game(crew = [0], seed = 534, difficulty = 1) {
  const m = practice(51, court.duration, seed)
  m.difficulty = difficulty
  for (const a of m.people) {
    a.active = crew.includes(a.i)
    a.bot = false
  }
  const d = court.init(m)
  let done = false
  const act = (cmd: string, i = crew[0]) => court.act(d, m, i, cmd)
  const run = (ms: number, delta = 40) => {
    while (ms > 0 && !done) {
      const step = Math.min(ms, delta)
      m.elapsed += step
      done = !!court.tick(d, m, step / 1000)
      ms -= step
    }
    return done
  }
  return { d, m, act, run, me: d.players[crew[0]]!, malik: d.players[captain]!, rank: () => court.rank(d, m) }
}

describe('Sunset Court', () => {
  it('freezes a six-player approach during a raid and resumes the same jump for every phone', () => {
    const { game, w, s, t, use } = setup(11, 6)
    const venue = place(51)
    Object.assign(w.van, { x: venue.x - 2, z: venue.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
    const step = (ms: number) => {
      for (let j = 0; j < ms; j += 40) game.advance(game.now + Math.min(40, ms - j))
    }
    const view = (i: number) => stateFor(s, names[i], t)
    const writer = new SceneWriter(),
      reader = new SceneReader()
    const phone = (frame: number) => reader.read(structuredClone(writer.write(frame, names[5], view(5))))!
    for (let i = 0; i < 6; i++) {
      use('visit:enter', i)
      use('visit:counter', i)
      use(i === 0 ? 'visit:invite' : 'visit:join:' + w.city!.guests![0].session, i)
    }
    use('visit:start')
    step(4800)
    const d = view(0).world!.festival!.data as CourtState
    expect(roster(d)).toHaveLength(12)
    const p = d.players[0]!
    Object.assign(p, { x: 0, z: 2.21, vz: -4 })
    use('fest:load')
    expect(p.takeoff?.kind).toBe('dunk')
    step(charge(p) - 80)
    const before = structuredClone(view(0).world!.festival!)
    expect(phone(1).world!.festival!.data).toEqual(before.data)
    for (const person of w.people) person.hiddenUntil = game.now + 60000
    t.raid.begin()
    expect(w.raid?.interrupted).toBe('road')
    step(2100)
    use('fest:shoot')
    use('fest:pass:2')
    expect(view(0).world!.festival).toBeUndefined()
    t.raid.finish()
    for (let i = 0; i < 120 && w.raid; i++) step(40)
    expect(view(0).world!.festival).toEqual(before)
    expect(phone(2).world!.festival!.data).toEqual(before.data)
    step(80)
    use('fest:shoot')
    expect(d.ball).toMatchObject({ kind: 'shot', finish: 'dunk' })
    step(310)
    expect(d.score).toEqual([2, 0])
    expect(phone(3).world!.festival!.data).toEqual(d)
    step(600)
    expect(p.shots).toBe(1)
  })
  it('lets a cutter signal a return pass and get a brief catch-and-shoot advantage', () => {
    const { d, m, act, run, me } = game([0, 3])
    const mate = d.players[3]!
    m.people[3].bot = true
    for (const i of [6, 7]) Object.assign(d.players[i]!, { x: -5, z: 1.2 + (i % 2) })
    Object.assign(mate, { x: 4.74, z: 6 })
    run(120)
    act('pass:3')
    run(500)
    expect(d.ball.from).toBe(3)
    const before = dist(me)
    act('cut')
    expect(me.call).toBeGreaterThan(m.elapsed)
    run(445)
    expect(dist(me)).toBeLessThan(before - 1.85)
    run(820)
    expect(d.ball).toMatchObject({ kind: 'held', from: 0 })
    expect(mate.passes).toBe(1)
    expect(d.until).toBe(shotClock)
    const quick = windowMs(d, me, m.elapsed, 0, 0)
    expect(quick).toBeGreaterThan(windowMs(d, me, m.elapsed + 1550, 0, 0))
  })
  it('gives a defender time to reach for a risky pass on a later check', () => {
    for (const difficulty of [0, 2]) {
      const { d, m, act, run, me, malik } = game([0, 1], 99, difficulty)
      d.checks[0] = 2
      m.elapsed = 292
      Object.assign(d.players[1]!, { x: 5.42, z: me.z })
      Object.assign(malik, { x: 3.1, z: me.z - 1.04 })
      expect(passLane(d, me, d.players[1]!, m.elapsed)).toBe('tight')
      act('pass:1')
      run(480)
      if (difficulty === 2) {
        expect(malik.steals).toBe(1)
        expect(d.play).toBe('pick')
        expect(me.passes).toBe(0)
      } else {
        expect(malik.steals).toBe(0)
        expect(me.passes).toBe(1)
      }
    }
  })
  it('keeps an automatic outlet live without awarding an absent passer credit', () => {
    const { d, m, me, run } = game([0, 2])
    m.people[0].locked = true
    run(1500)
    expect(d.ball).toMatchObject({ kind: 'pass', from: 0, to: 2 })
    run(500)
    expect(d.ball).toMatchObject({ kind: 'held', from: 2 })
    expect(d.until).toBe(shotClock)
    expect(d.assist).toBe(-1)
    expect(me.passes).toBe(0)
  })
  it('needs a real jump before contact, so a last-frame block cannot erase a release', () => {
    for (const lead of [15, 227]) {
      const { d, m, me, malik, act, run } = game()
      d.ball = { kind: 'held', from: captain, at: 0 }
      Object.assign(malik, { x: 0, z: 5, yaw: 0, held: 1150 })
      Object.assign(me, { x: 0, z: 3.6 })
      m.elapsed = malik.held + windup(d, malik, m.difficulty) - lead
      act('block')
      run(lead + 10)
      expect(me.blocks).toBe(lead === 15 ? 0 : 1)
    }
  })
  it('cannot dribble away in midair or hang above the rim indefinitely', () => {
    const { d, m, act, run, me, malik } = game()
    Object.assign(malik, { x: 5.4, z: 4 })
    m.people[0].pad.go = 1
    run(1080)
    act('load')
    m.people[0].pad.go = 0
    const start = me.held
    const target = charge(me)
    run(target - 75)
    act('cross')
    expect(me.held).toBe(start)
    expect(me.move).not.toBe('cross')
    run(410)
    expect(me.shots).toBe(1)
    run(280)
    expect(me.points).toBe(0)
    expect(d.ball.kind).not.toBe('shot')
  })
  it('keeps a rushed finish below the rim rather than teleporting it into a dunk', () => {
    const { d, m, act, run, malik } = game()
    Object.assign(malik, { x: 5.4, z: 4 })
    m.people[0].pad.go = 1
    run(1080)
    act('load')
    run(90)
    const hand = ballPoint(d, m.elapsed)
    act('shoot')
    const b = d.ball
    if (b.kind !== 'shot') throw Error('Expected an early shot')
    expect(b.finish).not.toBe('dunk')
    expect(b.start.y).toBeLessThan(rim)
    expect(b.start.y).toBeCloseTo(hand.y)
    expect(dist(hand, b.start)).toBeLessThan(0.05)
    run(b.ms + 5)
    expect(d.score).toEqual([0, 0])
  })
  it('lets a guard take away the dunk without granting a block for standing still', () => {
    const { d, m, act, run, me, malik } = game()
    Object.assign(malik, { x: 5.4, z: 4 })
    m.people[0].pad.go = 1
    run(1080)
    act('load')
    m.people[0].pad.go = 0
    expect(me.takeoff?.kind).toBe('dunk')
    Object.assign(malik, { x: 0, z: 1.17, ready: m.elapsed + 1500 })
    run(charge(me))
    act('shoot')
    expect(d.ball).toMatchObject({ kind: 'shot', finish: 'layup' })
    expect(malik.blocks).toBe(0)
    run(700)
    expect(me.points).toBe(2)
  })
  it('catches the bounce once and keeps the ball in the hands through a jumper', () => {
    const { d, m, act, run, me } = game()
    run(70)
    act('load')
    let point = ballPoint(d, m.elapsed)
    const target = m.elapsed + charge(me)
    while (m.elapsed < target) {
      run(Math.min(20, target - m.elapsed))
      const next = ballPoint(d, m.elapsed)
      expect(next.y).toBeGreaterThanOrEqual(point.y - 0.001)
      point = next
    }
    act('shoot')
    const start = ballPoint(d, m.elapsed)
    expect(dist(start, point)).toBeLessThan(0.025)
    expect(Math.abs(start.y - point.y)).toBeLessThan(0.025)
  })
  it('drops a pump fake from the actual shooting pocket into the next bounce', () => {
    const { d, m, act, run } = game()
    act('load')
    run(510)
    const before = ballPoint(d, m.elapsed)
    act('cross')
    const after = ballPoint(d, m.elapsed)
    expect(dist(before, after)).toBeLessThan(0.02)
    expect(Math.abs(before.y - after.y)).toBeLessThan(0.02)
    expect(ballPoint(d, m.elapsed + 150).y).toBeCloseTo(0.122)
  })
  it('picks up a low pass from the dribble and meets it at the receiving hands', () => {
    const { d, m, act, run } = game([0, 3])
    run(286)
    const low = ballPoint(d, m.elapsed)
    act('pass:3')
    const b = d.ball
    if (b.kind !== 'pass') throw Error('Expected a pass')
    const outbound = ballPoint(d, m.elapsed)
    expect(dist(low, outbound)).toBeLessThan(0.05)
    expect(Math.abs(low.y - outbound.y)).toBeLessThan(0.05)
    const target = ballPoint(d, m.elapsed + b.ms)
    run(b.ms)
    expect(d.ball).toMatchObject({ kind: 'held', from: 3 })
    const caught = ballPoint(d, m.elapsed)
    expect(dist(caught, target)).toBeLessThan(0.05)
    expect(Math.abs(caught.y - target.y)).toBeLessThan(0.05)
  })
  it('lets a tough defender anticipate a repeated crossover but also fall for a change of pace', () => {
    const rematch = (mixItUp: boolean) => {
      const { d, m, act, run, me, malik } = game([0], 651, 2)
      act('cross')
      run(380)
      act('load')
      run(charge(me))
      act('shoot')
      run(1350)
      expect(me.points).toBe(3)
      // Same check on the next possession. An experienced guard has
      // seen the wide crossover once, but has not seen a drive yet.
      d.ball = { kind: 'dead', at: m.elapsed - 1340, from: captain, points: 2 }
      run(10)
      m.people[0].pad.go = mixItUp ? 1 : 0
      act('cross')
      m.people[0].pad.go = 0
      run(380)
      act('load')
      run(charge(me))
      act('shoot')
      return { d, me, malik }
    }
    const same = rematch(false)
    expect(same.d.play).toBe('block')
    expect(same.malik.blocks).toBe(1)
    const changed = rematch(true)
    expect(changed.d.ball.kind).toBe('shot')
    expect(changed.malik.blocks).toBe(0)
  })
  it('makes Malik attack an unguarded lane instead of waiting for the defense to return', () => {
    const { d, run, me, malik } = game([0], 137, 2)
    Object.assign(me, { x: 4, z: 3 })
    Object.assign(malik, { x: 0, z: 2.67, yaw: 0, vz: -3.4 })
    d.ball = { kind: 'held', from: captain, at: -1070 }
    run(20)
    expect(malik.held).toBeGreaterThanOrEqual(0)
    expect(malik.takeoff?.kind).toBe('dunk')
    run(950)
    expect(malik.shots).toBe(1)
  })
  it('attacks a gap with a forward cross while a plain cross creates lateral space', () => {
    const reach = (go: number) => {
      const { m, me, act, run } = game()
      Object.assign(m.people[0].pad, { go, steer: 1 })
      act('cross')
      Object.assign(m.people[0].pad, { go: 0, steer: 0 })
      run(348)
      return me
    }
    const drive = reach(1),
      wide = reach(0)
    expect(drive.z).toBeLessThan(wide.z - 0.97)
    expect(drive.x).toBeGreaterThan(1.12)
    expect(wide.x).toBeGreaterThan(drive.x + 0.38)
  })
  it('plants for a step-back three when the stick is pulled away from the hoop', () => {
    const { d, m, me, malik, act, run } = game()
    Object.assign(me, { x: 0, z: 5.19, yaw: 0 })
    Object.assign(malik, { x: 0, z: 3.92 })
    m.people[0].pad.go = -1
    act('cross')
    m.people[0].pad.go = 0
    run(395)
    expect(me.z).toBeGreaterThan(6.25)
    expect(Math.abs(me.x)).toBeLessThan(0.66)
    expect(malik.move).not.toBe('stumble')
    expect(d.until).toBe(shotClock)
    act('load')
    run(charge(me))
    act('shoot')
    run(1300)
    expect(me.points).toBe(3)
  })
  it('lets an open running start reach the rim and put the ball down through it', () => {
    const { d, m, me, malik, act, run } = game()
    Object.assign(malik, { x: 5, z: 3.9 })
    m.people[0].pad.go = 1
    run(1080)
    expect(me.z).toBeGreaterThan(1.94)
    expect(me.z).toBeLessThan(2.6)
    act('load')
    m.people[0].pad.go = 0
    run(charge(me))
    const before = ballPoint(d, m.elapsed)
    act('shoot')
    const b = d.ball
    if (b.kind !== 'shot') throw Error('Expected an uncontested finish')
    expect(b.start.y).toBeGreaterThan(rim)
    expect(dist(b.start)).toBeLessThan(0.48)
    expect(Math.abs(b.start.y - before.y)).toBeLessThan(0.12)
    expect(dist(b.start, before)).toBeLessThan(0.12)
    expect(ballPoint(d, b.at + b.ms * 0.6).y).toBeLessThan(b.start.y)
    run(b.ms + 10)
    expect(d.score).toEqual([2, 0])
    expect(d.ball).toMatchObject({ kind: 'dead', finish: 'dunk' })
  })
  it('uses the glass from the lane without a running start and leaves a late layup live', () => {
    for (const late of [0, 280]) {
      const { d, me, malik, act, run } = game()
      Object.assign(me, { x: 1.1, z: 1.6 })
      Object.assign(malik, { x: -4, z: 4 })
      act('load')
      run(charge(me) + late)
      act('shoot')
      const b = d.ball
      if (b.kind !== 'shot') throw Error('Expected a layup')
      const path = Array.from({ length: 41 }, (_, j) => ballPoint(d, b.at + (j * b.ms) / 40))
      const glass = path.reduce((a, b) => (a.z < b.z ? a : b))
      expect(glass.z).toBeCloseTo(-0.29, 1)
      expect(glass.y).toBeGreaterThan(rim + 0.1)
      expect(glass.y).toBeLessThan(3.95)
      expect(path.at(-1)!.y).toBeCloseTo(rim)
      run(b.ms + 10)
      expect(d.ball.kind).toBe(late ? 'loose' : 'dead')
      expect(me.points).toBe(late ? 0 : 2)
    }
  })
  it('keeps a defender in the lane relevant even with a full head of steam', () => {
    const { d, m, me, malik, act, run } = game()
    Object.assign(me, { x: 0, z: 3.8, yaw: 0 })
    Object.assign(malik, { x: 0, z: 1.17 })
    m.people[0].pad.go = 1
    run(340)
    m.people[0].pad.go = 0
    act('load')
    run(charge(me) - 154)
    Object.assign(malik, { move: 'block', at: m.elapsed })
    run(154)
    act('shoot')
    expect(d.play).toBe('block')
    expect(malik.blocks).toBe(1)
    expect(me.points).toBe(0)
  })
  it('cannot hold forward against the baseline to manufacture a running finish', () => {
    const { d, m, me, malik, act, run } = game()
    Object.assign(me, { x: 0, z: 1.17 })
    Object.assign(malik, { x: 5, z: 5 })
    m.people[0].pad.go = 1
    run(500)
    act('load')
    run(charge(me))
    act('shoot')
    expect(d.ball).toMatchObject({ kind: 'shot', finish: 'layup' })
  })
  it('cancels a running finish on interruption and never turns a later jumper into a dunk', () => {
    const { d, m, me, malik, act, run } = game()
    Object.assign(malik, { x: 5, z: 3.9 })
    m.people[0].pad.go = 1
    run(1080)
    act('load')
    run(148)
    m.people[0].locked = true
    run(160)
    m.people[0].locked = false
    m.people[0].pad.go = 0
    run(160)
    expect(me.held).toBe(-1)
    expect(ballPoint(d, m.elapsed).y).toBeLessThan(1.2)
    Object.assign(me, { x: 0, z: 7 })
    act('load')
    run(charge(me))
    act('shoot')
    expect(d.ball).toMatchObject({ kind: 'shot', points: 3 })
    run(1300)
    expect(me.points).toBe(3)
  })
  it('uses the ball at release instead of allowing blocks through a shooter’s shoulder', () => {
    const { me, malik } = game()
    Object.assign(me, { x: 0, z: 5, yaw: 0 })
    Object.assign(malik, { x: 1.62, z: 4.68 })
    expect(canBlock(malik, me, 500)).toBe(false)
    Object.assign(malik, { x: 0, z: 3.29 })
    expect(canBlock(malik, me, 500)).toBe(true)
  })
  it('makes a beaten guard turn and plant before contesting a quick crossover jumper', () => {
    for (const side of [-1, 1]) {
      const { d, m, me, malik, act, run } = game([0], 534, side === 1 ? 2 : 1)
      d.seed = 1
      m.elapsed = 2680
      me.shots = 1
      Object.assign(me, { x: 0, z: 4.94, yaw: 0 })
      Object.assign(malik, { x: 0.31 * side, z: 6.03, yaw: 0 })
      m.people[0].pad.steer = side
      act('cross')
      run(20)
      m.people[0].pad.steer = 0
      run(352)
      expect(dist(me, malik)).toBeGreaterThan(2)
      // Give the player time to read the open-shot cue after the plant.
      run(146)
      act('load')
      run(charge(me))
      act('shoot')
      expect(d.ball.kind).toBe('shot')
      run(1230)
      expect(me.points).toBeGreaterThanOrEqual(2)
    }
  })
  it('lets a recovering defender stay down for the fake and block on the actual release', () => {
    for (const remaining of [450, 205]) {
      const { d, m, me, malik, act, run } = game([0], 391, 2)
      d.seed = 12
      d.checks[1] = 3
      d.ball = { kind: 'held', from: captain, at: 0 }
      Object.assign(malik, { x: 0, z: 4.9, yaw: 0, held: 850 })
      Object.assign(me, { x: 0, z: 3.6, blocks: 2 })
      m.elapsed = malik.held + windup(d, malik, m.difficulty) - remaining
      act('block')
      run(remaining + 20)
      if (remaining > 400) {
        expect(malik.move).toBe('cross')
        expect(malik.shots).toBe(0)
        expect(me.blocks).toBe(2)
      } else {
        expect(d.play).toBe('block')
        expect(me.blocks).toBe(3)
      }
    }
  })
  it('distinguishes a narrow win on low conversion from efficient team play and timed finishes', () => {
    const { d, me, rank } = game()
    d.score = [11, 10]
    d.winner = 0
    Object.assign(me, { points: 11, shots: 12 })
    const narrow = rank()[0].score
    expect(narrow).toBeGreaterThanOrEqual(60)
    expect(narrow).toBeLessThan(90)
    Object.assign(me, { shots: 5, blocks: 1, steals: 1, swishes: 2 })
    expect(rank()[0].score).toBeGreaterThanOrEqual(90)
    d.score[1] = 4
    expect(rank()[0].score).toBe(100)
    me.swishes = 0
    expect(rank()[0].score).toBeLessThan(100)
  })
  it('keeps a dribbler’s body between the off hand and a swiping defender', () => {
    const { d, me, malik } = game()
    d.ball = { kind: 'held', at: 0, from: captain }
    Object.assign(malik, { x: 0, z: 5, hand: 1, yaw: 0 })
    Object.assign(me, { x: -1.35, z: 5 })
    expect(canSteal(d, me, 838)).toBe(false)
    me.x = 1.35
    expect(canSteal(d, me, 838)).toBe(true)
    malik.hand = -1
    expect(canSteal(d, me, 838)).toBe(false)
    me.x = 0
    me.z = 6.29
    expect(canSteal(d, me, 838)).toBe(false)
  })
  it('lights up on the first full bounce after the check, with no single-frame opening flash', () => {
    const { d, me, malik } = game()
    d.ball = { kind: 'held', from: captain, at: 0 }
    Object.assign(malik, { x: 0, z: 5, yaw: 0 })
    Object.assign(me, { x: 0, z: 3.7 })
    for (const inbound of [1, 2, 3]) {
      d.checks[1] = inbound
      expect(canSteal(d, me, 475)).toBe(false)
      expect(canSteal(d, me, 724)).toBe(true)
    }
  })
  it('mixes a pull-up, change of hand and ordinary drives after the opening check', () => {
    let quick = 0,
      crosses = 0,
      steals = 0,
      attempts = 0
    for (let seed = 1; seed <= 18; seed++) {
      const { d, m, run, act, me, malik } = game([0], seed * 8191, 2)
      d.ball = { kind: 'dead', at: 0, from: 0, points: 3 }
      d.checks[1] = 1 + (seed % 4)
      m.elapsed = 1310
      run(40)
      m.people[0].pad.go = 1
      let shifted = false
      for (let j = 0; j < 126; j++) {
        run(40)
        if (malik.move === 'cross') shifted = true
        if (me.steals || malik.shots) break
        if (canSteal(d, me, m.elapsed) && me.ready <= m.elapsed) act('steal')
      }
      crosses += Number(shifted)
      steals += me.steals
      attempts += malik.shots
      quick += Number(!shifted && malik.shots > 0 && m.elapsed < 3250)
    }
    expect(attempts).toBeGreaterThanOrEqual(7)
    expect(quick).toBeGreaterThan(0)
    expect(crosses).toBeGreaterThan(0)
    expect(steals).toBeGreaterThan(0)
  })
  it('does not award team participation for leaning against a boundary without moving', () => {
    const { d, m, me, run, rank } = game([0, 1])
    me.x = 0
    me.z = 9.97
    m.people[0].pad.go = -1
    run(1680)
    expect(me.distance).toBeLessThan(0.02)
    d.winner = 0
    d.score = [11, 0]
    expect(rank().find((row) => row.i === 0)?.score).toBe(0)
  })
  it('recommends the clear passing lane even if a closer teammate calls through a defender', () => {
    const { d, me, malik, act, run, m } = game([0, 1, 2])
    run(240)
    const covered = d.players[1]!,
      open = d.players[2]!
    Object.assign(covered, { x: 4.5, z: me.z })
    Object.assign(open, { x: -5.5, z: me.z })
    Object.assign(malik, { x: 2, z: me.z })
    act('call', 1)
    expect(passLane(d, me, covered, m.elapsed)).toBe('blocked')
    expect(passLane(d, me, open, m.elapsed)).toBe('open')
    expect(receiver(d, me, m.elapsed)).toBe(2)
    act('pass')
    expect(d.ball).toMatchObject({ kind: 'pass', to: 2 })
    run(540)
    expect(d.ball).toMatchObject({ kind: 'held', from: 2 })
    expect(me.passes).toBe(1)
  })
  it('shows a close lane when a defender is one swipe away and honours a deliberate risky pass', () => {
    const { d, me, malik, act, run, m } = game([0, 2])
    run(240)
    const wing = d.players[2]!
    Object.assign(wing, { x: 5, z: me.z })
    Object.assign(malik, { x: 2.5, z: me.z - 0.85 })
    expect(passLane(d, me, wing, m.elapsed)).toBe('tight')
    Object.assign(malik, { move: 'steal', at: m.elapsed })
    expect(passLane(d, me, wing, m.elapsed)).toBe('blocked')
    act('pass:2')
    expect(d.ball).toMatchObject({ kind: 'pass', to: 2 })
    run(420)
    expect(d.play).toBe('pick')
  })
  it('does not credit a distant player for a loose ball nobody has reached', () => {
    const { d, m, run, me, malik } = game()
    d.ball = { kind: 'loose', at: 0, from: 0, start: { x: 0, y: 1, z: 2 }, vx: 0, vy: 0, vz: 0 }
    m.elapsed = 3280
    run(80)
    expect(d.ball.kind).toBe('loose')
    expect(me.boards + malik.boards).toBe(0)
    run(380)
    expect(d.play).toBe('check')
    expect(me.boards + malik.boards).toBe(0)
  })
  it('calls a rebound only when the player can get hands to the descending ball during the jump', () => {
    const { d, m, me, act, run } = game()
    d.ball = { kind: 'loose', at: 0, from: 6, start: { x: 0, y: 3.05, z: 1.6 }, vx: 0, vy: 1.93, vz: 2.9 }
    Object.assign(me, { x: 0, z: 3.43 })
    Object.assign(d.players[6]!, { x: 6, z: 6 })
    expect(reboundRead(d, me, 0)?.jump).toBe(false)
    m.elapsed = 345
    const read = reboundRead(d, me, m.elapsed)
    expect(read?.jump).toBe(true)
    expect(read?.point.y).toBeLessThanOrEqual(2.69)
    expect(read?.point.z).toBeGreaterThan(3)
    act('block')
    run(350)
    expect(me.boards).toBe(1)
    expect(d.ball).toMatchObject({ kind: 'held', from: 0 })
  })
  it('punishes crossing into the defender but rewards driving away from the plant', () => {
    for (const dir of [-1, 1]) {
      const { me, malik, act, run, m } = game()
      run(280)
      Object.assign(malik, { x: 1, z: me.z - 1.12 })
      m.people[0].pad.steer = dir
      act('cross')
      expect(me.hand).toBe(dir)
      expect(malik.move).toBe(dir > 0 ? 'idle' : 'stumble')
    }
  })
  it('scores a precise release from the room clock and tells the shooter the actual early or late offset', () => {
    for (const delta of [0, -188, 184]) {
      const { d, me, run, act } = game()
      act('load')
      run(charge(me) + delta)
      act('shoot')
      expect(d.ball).toMatchObject({ kind: 'shot', release: delta })
      run(1300)
      expect(me.swishes ?? 0).toBe(delta === 0 ? 1 : 0)
      expect(me.points).toBe(delta === 0 ? 3 : 0)
    }
  })
  it('shares the live ball only with checked-in seats and accepts the receiver’s own controls', () => {
    const { game, w, s, t, use } = setup(11, 4)
    const venue = place(51)
    Object.assign(w.van, { x: venue.x - 2, z: venue.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
    const step = (ms: number) => {
      for (let time = 0; time < ms; time += 40) game.advance(game.now + Math.min(40, ms - time))
    }
    const read = (i: number) => stateFor(s, names[i], t).world?.festival?.data as CourtState | undefined
    for (const i of [1, 3]) {
      use('visit:enter', i)
      use('visit:counter', i)
      use(i === 1 ? 'visit:invite' : 'visit:join:' + w.city!.guests![1].session, i)
    }
    use('visit:start', 1)
    const d = read(1)!
    expect(d.crew).toEqual([1, 3])
    expect(read(3)).toBe(d)
    expect(read(0)).toBeUndefined()
    expect(read(2)).toBeUndefined()
    step(4850)
    use('fest:load', 3)
    use('fest:shoot', 0)
    expect(d.players[3]!.held).toBe(-1)
    use('fest:pass:3', 1)
    expect(d.ball.kind).toBe('pass')
    step(632)
    expect(d.ball.kind).toBe('held')
    expect(d.ball.from).toBe(3)
    use('fest:cross', 3)
    step(348)
    use('fest:load', 3)
    expect(d.players[3]!.held).toBeGreaterThan(0)
    step(charge(d.players[3]!))
    use('fest:shoot', 3)
    expect(d.ball.kind).toBe('shot')
    step(1380)
    expect(d.score[0]).toBeGreaterThan(0)
    expect(d.players[1]!.assists).toBe(1)
    use('visit:quit', 1)
    step(40)
    expect(read(1)).toBeUndefined()
    expect(read(3)?.crew).toEqual([3])
    expect(roster(d).map((p) => p.i)).toEqual([3, captain])
  })
  it.each([1, 2, 3, 4, 5, 6])('fields two teams of %i including the captain', (n) => {
    const seats = [0, 1, 2, 3, 4, 5].slice(6 - n)
    const { d, rank } = game(seats)
    const live = roster(d)
    expect(live.filter((p) => !team(p.i)).map((p) => p.i)).toEqual(seats)
    expect(live.filter((p) => team(p.i))).toHaveLength(n)
    expect(height(captain)).toBeGreaterThan(2.15)
    expect(d.ball.from).toBe(seats[0])
    expect(rank().map((p) => p.score)).toEqual(seats.map(() => 0))
  })
  it('rejects nonparticipants, malformed commands, early inputs and locked players', () => {
    const { d, m, act } = game([1, 3])
    const before = JSON.stringify(d)
    for (const i of [0, -1, 6, 23, 1]) {
      if (i === 1) m.elapsed = -1
      for (const c of ['cross', 'load', 'shoot', 'pass:3', 'steal', 'block']) act(c, i)
    }
    m.elapsed = 80
    m.people[1].locked = true
    for (const c of ['load', 'cross', 'pass']) act(c)
    m.people[1].locked = false
    for (const c of ['shoot', 'score:99', 'pass:1', 'pass:7', 'pass:03', 'pass:NaN', 'block']) act(c)
    expect(JSON.stringify(d)).toBe(before)
  })
  it.each([10, 33, 40, 80])('lets a well-timed jumper drop, with the same arc at %i ms ticks', (period) => {
    const { d, me, run, act, rank } = game()
    act('load')
    run(charge(me), period)
    act('shoot')
    const b = d.ball
    if (b.kind !== 'shot') throw Error('Expected a shot')
    expect(ballPoint(d, b.at + b.ms / 2).y).toBeGreaterThan(rim)
    expect(ballPoint(d, b.at + b.ms).y).toBeCloseTo(rim)
    expect(d.score).toEqual([0, 0])
    run(b.ms + 4, period)
    expect(d.score).toEqual([3, 0])
    expect(me.points).toBe(3)
    expect(rank()[0].score).toBeLessThan(60)
    run(1500, period)
    expect(d.ball.from).toBe(captain)
  })
  it('dribbles, moves with the camera, shakes a guard and enforces the move clock', () => {
    const { d, m, me, run, act } = game()
    expect(ballPoint(d, 290).y).toBeCloseTo(0.122)
    expect(ballPoint(d, 580).y).toBeGreaterThan(0.9)
    const start = dist(me)
    m.people[0].pad.go = 1
    run(420)
    expect(dist(me)).toBeLessThan(start - 0.9)
    m.people[0].pad.go = 0
    m.people[0].pad.steer = 1
    const before = ballPoint(d, m.elapsed)
    act('cross')
    expect(ballPoint(d, m.elapsed)).toEqual(before)
    expect(ballPoint(d, m.elapsed + 150).y).toBeCloseTo(0.122)
    expect(d.until).toBe(shotClock)
    const until = me.ready
    run(320)
    expect(me.x).toBeGreaterThan(1.45)
    act('cross')
    expect(me.ready).toBe(until)
  })
  it('keeps misses live for rebounds and expires a stalled possession', () => {
    const { d, me, run, act } = game()
    act('load')
    run(110)
    act('shoot')
    run(1180)
    expect(d.ball.kind).toBe('loose')
    expect(d.score).toEqual([0, 0])
    const q = ballPoint(d, 1910)
    me.x = q.x
    me.z = q.z
    run(365)
    act('block')
    run(460)
    expect(d.ball.from).toBe(me.i)
    expect(me.boards).toBe(1)
    const still = game()
    still.m.people[0].locked = true
    still.run(shotClock + 1450)
    expect(still.d.ball.from).toBe(captain)
  })
  it('follows a miss off the iron without a jump in position and bounces after a make', () => {
    const { d, run, act, me } = game()
    act('load')
    run(charge(me) + 320)
    act('shoot')
    const b = d.ball
    if (b.kind !== 'shot') throw Error('No shot')
    expect(b.error).toBeGreaterThan(1)
    const hit = ballPoint(d, b.at + b.ms)
    run(b.ms)
    expect(d.ball.kind).toBe('loose')
    const ricochet = ballPoint(d, b.at + b.ms)
    expect(dist(hit, ricochet)).toBeLessThan(1e-6)
    expect(ricochet.y).toBeCloseTo(hit.y, 6)
    d.ball = { kind: 'dead', at: 0, from: me.i, points: 3 }
    expect(ballPoint(d, 0)).toEqual({ x: 0, y: rim, z: 0 })
    expect(ballPoint(d, 500).y).toBeLessThan(0.3)
    expect(ballPoint(d, 980).y).toBeGreaterThan(1.07)
    expect(ballPoint(d, 1400).y).toBeLessThan(0.5)
  })
  it('rebalances both teams on departures, including an intended receiver', () => {
    const { d, run, m, act, rank } = game([1, 3, 5])
    run(300)
    act('pass:5')
    expect(d.ball.kind).toBe('pass')
    m.people[5].active = false
    run(360)
    expect(roster(d)).toHaveLength(4)
    expect(d.players[d.ball.from]).toBeTruthy()
    m.people[1].active = false
    run(520)
    expect(roster(d).map((p) => p.i)).toEqual([3, captain])
    expect(rank().map((p) => p.i)).toEqual([3])
    expect(JSON.stringify(d)).not.toContain('NaN')
  })
  it('requires real play to beat the Breakers', () => {
    for (const n of [1, 3, 6]) {
      const { d, m, run, rank } = game(Array.from({ length: n }, (_, i) => i))
      expect(run(m.duration)).toBe(true)
      expect(d.winner).toBe(1)
      expect(d.score[1]).toBeGreaterThan(0)
      expect(rank().every((r) => r.score < 60)).toBe(true)
    }
  })
  it('rewards a player who creates space, times jumpers and guards Malik', () => {
    const { d, m, me, act, run, rank } = game()
    while (m.elapsed < m.duration && !run(40)) {
      const b = d.ball
      m.people[0].pad.go = 0
      if (b.kind === 'held' && b.from === me.i) {
        if (me.held >= 0) {
          if (m.elapsed - me.held >= charge(me) - 15) act('shoot')
        } else if ((me.move === 'cross' && m.elapsed - me.at >= 320) || m.elapsed < me.ready) act('load')
        else act('cross')
      } else if (b.kind === 'held') {
        const rival = d.players[b.from]!
        if (dist(me, rival) > 1.37) m.people[0].pad.go = 1
        if (canSteal(d, me, m.elapsed)) act('steal')
        if (rival.held >= 0 && m.elapsed - rival.held > 380 && canBlock(me, rival, m.elapsed)) act('block')
      }
    }
    expect(d.winner).toBe(0)
    expect(d.score[0]).toBeGreaterThanOrEqual(target)
    expect(rank()[0].score).toBeGreaterThanOrEqual(90)
    expect(rank()[0].detail).toContain(String(d.score[0]))
  })
  it('freezes between game ticks, cancels a gather on interruption and accepts a new shot', () => {
    const { d, m, me, act, run } = game()
    act('load')
    run(264)
    const paused = JSON.stringify(d)
    for (let i = 0; i < 24; i++) court.tick(d, m, 0)
    expect(JSON.stringify(d)).toBe(paused)
    m.people[0].locked = true
    run(40)
    expect(me.held).toBe(-1)
    m.people[0].locked = false
    run(46)
    act('shoot')
    expect(me.shots).toBe(0)
    act('load')
    run(charge(me))
    act('shoot')
    expect(me.shots).toBe(1)
  })
  it('credits the passer on a catch-and-shoot but never resets the clock on a pass', () => {
    const { d, run, act, me } = game([0, 3])
    const mate = d.players[3]!
    Object.assign(mate, { x: 4.4, z: 4.72 })
    for (const i of [6, 7]) Object.assign(d.players[i]!, { x: -5, z: 1.75 + (i % 2) })
    run(219)
    act('call', 3)
    act('pass')
    const pass = d.ball
    if (pass.kind !== 'pass') throw Error('Pass never left the shooter')
    expect(pass.to).toBe(3)
    run(pass.ms + 35)
    expect(d.until).toBe(shotClock)
    expect(d.ball.from).toBe(3)
    expect(me.passes).toBe(1)
    act('load', 3)
    run(charge(mate))
    act('shoot', 3)
    run(1500)
    expect(me.assists).toBe(1)
    expect(mate.points).toBe(3)
    expect(d.score[0]).toBe(3)
  })
  it('intercepts a pass through a defender in the lane', () => {
    const { d, run, act, me, malik } = game([0, 4])
    const wing = d.players[4]!
    Object.assign(wing, { x: 5.62, z: me.z })
    Object.assign(malik, { x: 2.92, z: me.z })
    run(250)
    act('pass:4')
    run(508, 80)
    expect(malik.steals).toBe(1)
    expect(me.passes).toBe(0)
    expect(d.play).toBe('pick')
    expect(d.ball.from).toBe(captain)
    expect(d.until).toBeGreaterThan(shotClock)
  })
  it('punishes a stationary shooter even on an otherwise perfect release', () => {
    const { d, run, act, me, malik } = game()
    run(2640)
    act('load')
    run(charge(me))
    act('shoot')
    expect(d.play).toBe('block')
    expect(d.ball.kind).toBe('loose')
    expect(malik.blocks).toBe(1)
    expect(me.points).toBe(0)
  })
  it('lets a defender block Malik on the way up and prevents instant repeats', () => {
    const { d, m, run, act, me, malik } = game()
    act('load')
    run(charge(me))
    act('shoot')
    run(2600)
    for (let step = 0; step < 149; step++) {
      if (d.ball.kind === 'held' && d.ball.from === captain) {
        m.people[0].pad.go = 1
        if (malik.held >= 0 && m.elapsed - malik.held > 390 && canBlock(me, malik, m.elapsed)) break
      }
      run(40)
    }
    expect(malik.held).toBeGreaterThanOrEqual(0)
    act('block')
    const at = me.at
    run(145)
    act('block')
    act('steal')
    expect(me.at).toBe(at)
    run(390)
    expect(me.blocks).toBe(1)
    expect(d.play).toBe('block')
    expect(d.score[1]).toBe(0)
  })
  it('allows an in-flight buzzer beater and has a deterministic tied horn', () => {
    const last = game()
    last.m.elapsed = last.m.duration - 840
    last.d.until = last.m.duration + 900
    last.d.score = [5, 7]
    last.act('load')
    // The opening call can be set late by a paused session. Keep the guard off this jumper.
    last.malik.locked = true
    last.run(charge(last.me))
    last.act('shoot')
    expect(last.d.ball.kind).toBe('shot')
    expect(last.run(840 - charge(last.me))).toBe(true)
    expect(last.d.winner).toBe(0)
    expect(last.d.score).toEqual([8, 7])
    expect(last.rank()[0].score).toBeGreaterThanOrEqual(60)
    for (const lastScore of [0, 1] as const) {
      const tie = game()
      tie.m.elapsed = tie.m.duration - 40
      tie.d.score = [8, 8]
      tie.d.lastScore = lastScore
      expect(tie.run(40)).toBe(true)
      expect(tie.d.score[lastScore]).toBe(9)
      expect(tie.d.winner).toBe(lastScore)
    }
  })
  it('excludes an absent player from a group win bonus and rewards defense and assists', () => {
    const { d, rank, m, run } = game([0, 1, 3])
    m.elapsed = m.duration - 40
    d.score = [10, 3]
    Object.assign(d.players[0]!, { points: 8, shots: 4 })
    // An idle seat can get a ricochet or intercept a poorly aimed pass.
    Object.assign(d.players[1]!, { boards: 1, steals: 1 })
    Object.assign(d.players[3]!, { points: 2, assists: 2, steals: 1, blocks: 1 })
    run(40)
    const rows = rank()
    expect(rows.slice(0, 2).every((r) => r.perfect && r.score >= 90)).toBe(true)
    expect(rows[2].i).toBe(1)
    expect(rows[2].score).toBeLessThan(60)
  })
  it.each([1, 3, 6])('keeps snapshots bounded in a full match of size %i', (n) => {
    const { d, rank, m, run } = game(
      Array.from({ length: n }, (_, i) => i),
      403 + n,
      n % 3,
    )
    for (const a of m.people) a.bot = true
    let pass = false,
      shot = false
    let j = 0
    for (; j < 3500 && !run([80, 21, 37, 47][j % 4]); j++) {
      pass ||= d.ball.kind === 'pass'
      shot ||= d.ball.kind === 'shot'
      if (j % 80) continue
      const players = roster(d)
      expect(players.length).toBe(2 * n)
      expect(players.every((p) => Number.isFinite(p.x + p.z + p.vx + p.vz + p.yaw))).toBe(true)
      expect(JSON.stringify(d).length).toBeLessThan(7600)
    }
    expect(j).toBeLessThan(3500)
    expect(shot).toBe(true)
    if (n > 1) expect(pass).toBe(true)
    expect(d.winner).toBeGreaterThanOrEqual(0)
    expect(d.score[0]).not.toBe(d.score[1])
    const results = rank()
    expect(results).toHaveLength(n)
    for (const [k, r] of results.entries()) {
      expect(Number.isInteger(r.score)).toBe(true)
      expect(r.score).toBeLessThanOrEqual(k ? results[k - 1].score : 100)
      expect(r.perfect).toBe(r.score >= 90)
      if (d.winner === 1) expect(r.score).toBeLessThan(60)
    }
  })
})
