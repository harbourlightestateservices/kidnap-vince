import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { angle, canWalk, dist, eye, type Point } from '../shared/sim'
import { roadBlocks, roadZ } from '../shared/road'
import { east, marketZ, pierXs, west } from '../shared/blocks'

function pedestrian() {
  const { t, w, s, game } = setup(6, 2)
  const p = w.people[0]
  Object.assign(w.van, { x: 325, z: marketZ, yaw: Math.PI / 2, speed: 0 })
  Object.assign(p, { x: 330, z: marketZ, seat: -1, inside: false, yaw: Math.PI / 2, stamp: 0, held: -1 })
  let seq = 0
  function input(use: string, go = 1, sprint = false) {
    t.control(s.players[0], {
      type: 'control',
      value: {
        seq: ++seq,
        use,
        go,
        steer: 0,
        yaw: p.yaw,
        pitch: 0,
        sprint,
      },
    })
  }
  function move(ms: number, go = 1, right = 0) {
    for (let elapsed = 0; elapsed < ms; elapsed += 20) {
      game.now += 20
      t.party.movement(0.02)
      t.walk(p, go, right, 0.02)
    }
  }
  return { t, s, w, p, game, input, move }
}

it('steps up a kerb without snapping the camera or changing the height of the sidewalk', () => {
  const { p } = pedestrian()
  p.z = marketZ + 6.32
  const road = eye(p, 0)
  let previous = road
  for (let n = 0; n < 28; n++) {
    p.z += 0.05
    const next = eye(p, 0)
    expect(Math.abs(next - previous)).toBeLessThan(0.055)
    previous = next
  }
  expect(previous - road).toBeCloseTo(0.14, 3)
})

it('covers less horizontal distance uphill while preserving pace along the slope', () => {
  const { p, move } = pedestrian()
  Object.assign(p, { x: 468, z: -577, yaw: 0 })
  move(1000)
  expect(-577 - p.z).toBeLessThan(3.5)
  expect(-577 - p.z).toBeGreaterThan(3.2)
  expect(p.speed).toBeCloseTo(3.62, 1)
})

it('recovers a pedestrian trapped by a passing ride without a sprint or teleport to a checkpoint', () => {
  const { p, move, w } = pedestrian()
  Object.assign(p, { x: 325, z: marketZ })
  expect(canWalk(p, w.van, w)).toBe(false)
  move(20, 0)
  expect(canWalk(p, w.van, w)).toBe(true)
  expect(dist(p, w.van)).toBeLessThan(2)
  expect(p.speed).toBe(0)
  p.yaw = p.z < marketZ ? 0 : Math.PI
  move(80)
  expect(dist(p, w.van)).toBeGreaterThan(1.6)
})

it('stops at a hydrant, vaults with jump, and can land even if the stick is released', () => {
  const { p, input, move, w } = pedestrian()
  Object.assign(p, { x: 340.5, z: marketZ + 10.85 })
  move(440)
  expect(p.x).toBeLessThan(341.55)
  expect(p.x).toBeGreaterThan(341)
  input('jump')
  move(300, 0)
  expect(p.vaultAt).toBeDefined()
  expect(p.lift).toBeGreaterThan(1)
  expect(Math.abs(p.x - 342)).toBeLessThan(0.35)
  move(380, 0)
  expect(p.lift || 0).toBe(0)
  expect(p.x).toBeGreaterThan(342.5)
  expect(canWalk(p, w.van, w)).toBe(true)
  expect(p.speed).toBe(0)
})

it.each([
  [318, 1.56],
  [414, 0.74],
])('clears a bench or planter lengthwise along the pavement at %i', (x, radius) => {
  const { p, w, input, move } = pedestrian()
  Object.assign(p, { x: x - radius - 0.22, z: marketZ + 10.85 })
  input('jump', 0)
  move(300, 0)
  expect(p.vaultAt).toBeDefined()
  expect(p.lift).toBeGreaterThan(1)
  expect(Math.abs(p.x - x)).toBeLessThan(0.35)
  move(340, 0)
  expect(p.x).toBeGreaterThan(x + radius)
  expect(canWalk(p, w.van, w)).toBe(true)
})

it('keeps a high newspaper box solid and leaves the pavement open on its road side', () => {
  const { p, input, move } = pedestrian()
  Object.assign(p, { x: 197.2, z: marketZ + 10.85 })
  input('jump')
  move(840)
  expect(p.x).toBeLessThan(197.32)
  move(300, 0, -1)
  move(560)
  expect(p.x).toBeGreaterThan(199)
})

it('recovers an idle player even after input packets stop', () => {
  const { t, w, game, p } = pedestrian()
  game.now += 1000
  Object.assign(p, { x: 325, z: marketZ })
  t.walkRoad(0.04)
  expect(canWalk(p, w.van, w)).toBe(true)
  expect(p.speed).toBe(0)
})

it('keeps the takeoff stance when a crouch follows jump before the next tick', () => {
  const { p, input } = pedestrian()
  input('jump', 0)
  input('prone', 0)
  expect(p.stance).toBeUndefined()
})

it('rejects a vault onto a blocked landing and never crosses a full-height roadwork board', () => {
  const { p, input, move, w } = pedestrian()
  const board = roadBlocks[1]
  Object.assign(p, { x: board.x - 0.86, z: board.z })
  input('jump')
  move(880)
  expect(p.x).toBeLessThan(board.x - 0.8)
  expect(p.vaultAt).toBeUndefined()
  Object.assign(p, { x: 341.38, z: marketZ + 10.85 })
  Object.assign(w.van, { x: 343.9, z: p.z, yaw: 0 })
  input('jump')
  move(820)
  expect(p.x).toBeLessThan(341.6)
  expect(canWalk(p, w.van, w)).toBe(true)
})

it('buffers a just-before-landing jump, rejects midair spam and clears lift when boarding', () => {
  const { p, input, move, t } = pedestrian()
  input('crouch', 0)
  expect(p.stance).toBe('crouch')
  input('jump', 0)
  expect(p.stance).toBeUndefined()
  move(280, 0)
  input('jump', 0)
  move(300, 0)
  expect(p.lift).toBeLessThan(0.33)
  input('jump', 0)
  move(200, 0)
  expect(p.lift).toBeGreaterThan(0.25)
  t.sit(0, 0)
  expect(p.lift || 0).toBe(0)
  expect(p.jumpAt).toBeUndefined()
})

// Transform points on the actual angled landing, centred 1.823 m to the
// left of the venue's front door when looking out from the water.
function jetty(origin: number, d: number, left = -1.823) {
  const slope = (roadZ(origin + 2) - roadZ(origin - 2)) / 4
  const yaw = Math.PI - Math.atan(slope)
  return {
    x: origin + left * Math.cos(yaw) - d * Math.sin(yaw),
    z: roadZ(origin) + 11.55 - left * Math.sin(yaw) - d * Math.cos(yaw),
    yaw: angle(-yaw),
  }
}
it.each(pierXs)('descends the steps, swims a marked lane and climbs out of pier %i', (x) => {
  const { p, w, input, move } = pedestrian()
  Object.assign(p, jetty(x, 5))
  expect(canWalk(p, w.van, w)).toBe(true)
  const deck = eye(p, 0)
  move(1660)
  const stairs = eye(p, 0)
  expect(stairs).toBeLessThan(deck - 0.13)
  expect(stairs).toBeGreaterThan(deck - 0.85)
  move(1800)
  expect(p.swimming).toBe(true)
  expect(eye(p, 0)).toBeGreaterThan(-0.53)
  expect(eye(p, 0)).toBeLessThan(-0.08)
  const pace = p.speed
  expect(pace).toBeLessThan(2.7)
  expect(pace).toBeGreaterThan(1.1)
  input('prone')
  expect(p.stance).toBeUndefined()
  input('jump')
  move(100)
  expect(p.lift || 0).toBe(0)
  expect(p.speed).toBeGreaterThan(pace + 0.5)
  move(7500)
  expect(dist(p, jetty(x, 5))).toBeLessThan(25)
  expect(canWalk(p, w.van, w)).toBe(true)
  p.yaw = angle(p.yaw + Math.PI)
  move(7900)
  expect(p.swimming).toBeFalsy()
  expect(eye(p, 0)).toBeGreaterThan(deck - 0.09)
  expect(canWalk(p, w.van, w)).toBe(true)
})

it.each(pierXs)('reaches open water directly from the seafront gate at %i', (x) => {
  const { p, w, move } = pedestrian()
  Object.assign(p, jetty(x, -4, 0))
  move(1500)
  expect(dist(p, jetty(x, 1.43, 0))).toBeLessThan(0.05)
  move(500, 0, -1)
  move(3900)
  expect(p.swimming).toBe(true)
  expect(canWalk(p, w.van, w)).toBe(true)
})

it('aborts a vault when a vehicle moves onto the landing', () => {
  const { p, w, input, move } = pedestrian()
  Object.assign(p, { x: 341.38, z: marketZ + 10.85 })
  input('jump')
  move(200)
  expect(p.vaultAt).toBeDefined()
  Object.assign(w.van, { x: 343.9, z: p.z, yaw: 0 })
  move(500, 0)
  expect(p.vaultAt).toBeUndefined()
  expect(p.lift).toBe(0)
  expect(p.x).toBeLessThan(341.6)
  expect(canWalk(p, w.van, w)).toBe(true)
})

it('discards a buffered jump cancelled by a transfer', () => {
  const { p, input, move } = pedestrian()
  input('jump', 0)
  move(590, 0)
  input('jump', 0)
  Object.assign(p, { x: 347, z: marketZ, jumpAt: undefined, lift: 0 })
  move(300, 0)
  input('jump', 0)
  move(820, 0)
  expect(p.jumpAt).toBeUndefined()
  expect(p.lift).toBe(0)
})

it('accepts movement after a transfer cancels the jump mid-vault', () => {
  const { p, input, move } = pedestrian()
  Object.assign(p, { x: 341.38, z: marketZ + 10.85 })
  input('jump')
  move(120, 0)
  expect(p.vaultAt).toBeDefined()
  Object.assign(p, { x: 347, z: marketZ, jumpAt: undefined, lift: 0 })
  move(400)
  expect(p.vaultAt).toBeUndefined()
  expect(p.x).toBeGreaterThan(348)
})

it.each([west, east])('respects the striped end barrier at x=%i', (x) => {
  const { p, w, move } = pedestrian()
  const direction = x === west ? -1 : 1
  Object.assign(p, { x: x - direction * 1.8, yaw: (direction * Math.PI) / 2 })
  move(1000)
  expect((x - p.x) * direction).toBeGreaterThan(0.25)
  expect((x - p.x) * direction).toBeLessThan(0.6)
  expect(canWalk(p, w.van, w)).toBe(true)
})

it('keeps dry ground bounded along the outer rail away from the swimming piers', () => {
  const { w } = pedestrian()
  for (const x of [295, 316, 497, 689, 1111, 1533]) {
    const outside: Point = { x, z: roadZ(x) + 10.5 }
    expect(canWalk(outside, w.van, w)).toBe(false)
  }
})
