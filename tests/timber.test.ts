import { describe, expect, it } from 'vitest'
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { station, type Driver, type Input } from '../shared/sim'
import { axePitch, axePreview, axeViewOffset, targetHeight, targetZ, throwZ } from '../shared/activities'
import { pinPosition, pinRadius } from '../shared/timber'
import { AxeGuide, showAxes } from '../src/axes'
import { resultsMarkup } from '../src/podium'

const neutral: Input = { seq: 0, go: 0, steer: 0, yaw: Math.PI, pitch: 0.23 }
function lanes(seed = 37, players = 6) {
  const g = new Game(seed)
  for (const id of names) {
    g.join(id, id)
    g.input(id, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  g.now = 1300
  const t = g.street!, w = t.w, s = g.s
  s.sus = 0
  delete w.chase
  delete w.hunt
  w.stop = w.trip = 4
  s.players.slice(players).forEach((a) => (a.caught = 'Earlier stop'))
  t.outing.arrive()
  for (let j = 0; j < players; j++) {
    g.pick(12) // Unrelated game activity between check-ins cannot change the layout.
    w.people[j].seat = -1
    t.outing.use(j, 'order')
  }
  t.outing.after()
  const tick = () => t.outing.tick(0, 0.04, false, neutral)
  return { g, t, w, s, p: w.people[0], me: s.players[0], lane: station(w, 0).x, tick }
}

// Solve the low arc for the chosen point at the moment the blade will arrive.
function lineUp(p: Driver, lane: number, seconds: number, errorX = 0) {
  let landing = seconds + 0.71
  for (let n = 0; n < 8; n++) {
    const pin = pinPosition(p.tries, landing, p.axePattern)
    const dx = lane + (pin?.x ?? 0) + errorX - p.x
    const y = targetHeight(p.tries, landing) + (pin?.y ?? 0)
    const distance = Math.hypot(targetZ - p.z, dx)
    p.yaw = Math.atan2(dx, p.z - targetZ)
    p.pitch = axePitch(y, distance)
    landing = seconds + distance / (14 * Math.cos(p.pitch))
  }
}

describe('Timber lanes', () => {
  it('settles equal totals on aggregate precision even for a narrow margin', () => {
    const { g, s, w, t } = lanes(31, 2)
    for (let i = 0; i < 2; i++) {
      w.people[i].tries = w.people[i].work = 9
      s.players[i].score = 82
      s.players[i].secondary = i ? -0.125 : -0.129
    }
    g.now = w.limit
    t.outing.after()
    expect(w.step).toBe('places')
    expect(s.order[0]).toBe(names[1])
    expect(resultsMarkup(s, names[0])).toContain('4 mm closer')
  })
  it('uses one pin programme across all lanes and leaves a saved plain board playable', () => {
    const variants = new Set<number>()
    for (let seed = 3; seed <= 20; seed++) {
      const { w, p, lane } = lanes(seed)
      expect(p.axePattern).toBeDefined()
      expect(w.people.every((q) => q.axePattern === p.axePattern)).toBe(true)
      variants.add(p.axePattern!)
      p.tries = 2
      lineUp(p, lane, 3)
      const old = axePreview({ ...p, axePattern: undefined }, lane, 3)
      expect(old.points).toBeGreaterThan(0)
      expect(old.points).toBeLessThan(10)
      expect(old.pin).toBeUndefined()
    }
    expect(variants.size).toBeGreaterThanOrEqual(3)
  })

  it.each([0, 1, 2])('can land the full 132 on layout %i with no points until each contact', (layout) => {
    const { g, t, w, p, lane, me, tick } = lanes(7, 1)
    p.axePattern = layout
    for (let n = 0; n < 9; n++) {
      g.now = w.goal + 4000 * n + 360
      const seconds = (g.now - w.goal) / 1000
      lineUp(p, lane, seconds)
      const before = me.score
      t.outing.use(0, 'throw')
      const shot = p.throws![n]
      const bonus = n % 3 === 2
      expect(shot.points).toBe((bonus ? 13 : 10) * (n >= 6 ? 2 : 1))
      expect(shot.pin !== undefined).toBe(bonus)
      g.now = w.goal + Math.floor(shot.landing * 1000) - 1
      tick()
      expect(me.score).toBe(before)
      g.now += 2
      tick()
      tick()
      expect(me.score).toBe(before + shot.points)
      if (bonus) expect(p.tag).toMatch(/pin/i)
    }
    expect(me.score).toBe(132)
    expect(me.secondary).toBeCloseTo(0, 3)
  })

  it('keeps every pin in the playable pitch and yaw range from all four stance extremes', () => {
    const { p, lane } = lanes()
    for (const x of [-0.44, 0.44]) for (const z of [throwZ - 1.25, -16.3]) {
      p.x = lane + x
      p.z = z
      for (const tries of [2, 5, 8]) for (const pattern of [0, 1, 2]) {
        p.tries = tries
        p.axePattern = pattern
        for (let seconds = 0; seconds < 8; seconds += 0.17) {
          lineUp(p, lane, seconds)
          expect(Math.abs(Math.abs(p.yaw) - Math.PI)).toBeLessThan(0.175)
          expect(p.pitch).toBeGreaterThanOrEqual(0.05)
          expect(p.pitch).toBeLessThanOrEqual(0.448)
          expect(axePreview(p, lane, seconds).pin).toBeDefined()
        }
      }
    }
  })

  it('scores the underlying ring just outside the small stationary pin', () => {
    const { p, lane } = lanes()
    p.tries = 2
    for (const [offset, bonus] of [[-0.002, true], [0.002, false]] as const) {
      lineUp(p, lane, 8, pinRadius + offset)
      const shot = axePreview(p, lane, 8)
      expect(shot.pin !== undefined).toBe(bonus)
      expect(shot.points).toBeGreaterThan(0)
      if (!bonus) expect(shot.points).toBeLessThan(10)
    }
  })

  it('leads the rotating pin in the sight, then buries the blade at that local coordinate', () => {
    const { p, lane } = lanes()
    p.tries = 8
    lineUp(p, lane, 24)
    const shot = axePreview(p, lane, 24)
    const camera = new PerspectiveCamera()
    camera.rotation.set(p.pitch - axeViewOffset, -p.yaw, 0, 'YXZ')
    const sight = new AxeGuide(new Scene())
    sight.update(p, lane, 24, 24000, camera, true)
    expect(sight.pin.visible).toBe(true)
    expect(sight.pin.position.x - lane).toBeCloseTo(shot.dx, 4)
    expect(sight.pin.position.y).toBeCloseTo(shot.height, 4)
    sight.dispose()
    p.tries++
    p.throws = [shot]
    const target = new Group()
    target.position.set(lane, 1.65, targetZ)
    showAxes(target, p, 24 + shot.flight * 0.5)
    const blade = target.children[0]
    expect(blade.rotation.x).toBeCloseTo(Math.PI)
    for (const delay of [0.035, 0.67, 1.4]) {
      showAxes(target, p, shot.landing + delay)
      const tip = blade.getWorldPosition(new Vector3())
      expect(tip.x - lane).toBeCloseTo(shot.dx, 5)
      expect(tip.y - target.position.y).toBeCloseTo(shot.dy, 5)
      expect(tip.z).toBeCloseTo(targetZ, 2)
    }
  })

  it('stops a low axe on the deck and catches a sideways throw at the divider', () => {
    const { p, lane } = lanes()
    const low = axePreview({ ...p, pitch: 0.05 }, lane, 0)
    expect(low.points).toBe(0)
    expect(low.endZ).toBeLessThan(targetZ)
    expect(low.height).toBeCloseTo(0.18, 2)
    const side = axePreview({ ...p, pitch: 0.23, yaw: Math.PI - 0.17 }, lane, 0)
    expect(side.points).toBe(0)
    expect(side.endZ).toBeLessThan(targetZ - 2)
    expect(side.dx).toBeCloseTo(1.05)
    const target = new Group()
    target.position.set(lane, 1.65, targetZ)
    p.throws = [side]
    p.tries = 1
    showAxes(target, p, side.landing + 0.086)
    const bounce = target.children[0].getWorldPosition(new Vector3())
    expect(bounce.z).toBeCloseTo(side.endZ!, 1)
    expect(bounce.x - lane).toBeLessThan(1.05)
    expect(bounce.z).toBeGreaterThan(throwZ)
  })

  it('resumes on the same pin after SWAT interrupts a throw', () => {
    const { g, t, w, p, lane, me, tick } = lanes(23, 1)
    for (let n = 0; n < 3; n++) {
      g.now = w.goal + n * 1700
      lineUp(p, lane, n * 1.7)
      t.outing.use(0, 'throw')
      g.now += n === 2 ? 260 : 1000
      tick()
    }
    expect(me.score).toBe(20)
    const time = g.now - w.goal, blade = structuredClone(p.throws![2])
    w.people.forEach((q) => q.hiddenUntil = g.now + 60000)
    t.raid.begin()
    expect(w.raid).toBeDefined()
    w.raid!.until = g.now + 100
    for (let n = 0; w.raid && n < 500; n++) g.advance(g.now + 50)
    expect(g.now - w.goal).toBe(time)
    expect(p.throws![2]).toEqual(blade)
    g.now = w.goal + Math.ceil(blade.landing * 1000)
    tick()
    expect(me.score).toBe(33)
  })

  it('increases the field average with skill and lets ambitious rivals hit bonus pins', () => {
    const totals = []
    for (let skill = 0; skill < 3; skill++) {
      const { s, w, g } = lanes(23)
      s.skill = skill
      s.players.forEach((a) => a.online = false)
      for (let ms = 0; w.step === 'activity' && ms < 56000; ms += 80) g.advance(g.now + 80)
      expect(w.step).toBe('places')
      expect(w.people.every((p) => p.tries === 9)).toBe(true)
      if (skill === 2)
        expect(w.people.some((p) => p.throws!.some((shot) => shot.pin !== undefined))).toBe(true)
      totals.push(s.players.reduce((sum, a) => sum + a.score, 0))
    }
    expect(totals[1]).toBeGreaterThan(totals[0])
    expect(totals[2]).toBeGreaterThan(totals[1])
  })
})
