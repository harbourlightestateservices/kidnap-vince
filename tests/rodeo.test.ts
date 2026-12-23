import { expect, it } from 'vitest'
import { pierRound } from './pier-fixture'
import { tossFrame, bullFrame } from '../src/activityMotion'
import { nextBuck } from '../shared/rodeo'
import { Box3, Group, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three'
import { harness, mountBulls, riderStrap, ringShow } from '../src/rodeo-ring'
import { box } from '../src/art'
import { actorFor } from './cast-fixture'
import { moveMachine, ridePose } from '../src/rodeo-motion'

const centre = (p: { angle: number; energy: number }) =>
  Math.max(-1, Math.min(1, -p.angle / 1.88 - p.energy * 2.8))

it('runs different buck sequences across nights but an identical ride on all mats', () => {
  const tracks = Array.from({ length: 3 }, (_, k) => {
    const { w, p, run, input } = pierRound(8, 6, k)
    const samples: number[] = []
    run(18000, () => {
      for (let i = 1; i < 6; i++) {
        expect(w.people[i].angle).toBeCloseTo(p.angle, 4)
        input({ steer: centre(w.people[i]) }, i)
      }
      samples.push(Math.round(p.angle * 100))
      return { steer: centre(p) }
    })
    return samples
  })
  expect(new Set(tracks.map((t) => t.slice(0, 80).join())).size).toBe(1)
  expect(new Set(tracks.map((t) => t.slice(140).join())).size).toBe(3)
})

it('rewards meeting the buck with the right posture and gives no bonus seconds', () => {
  function ride(go: number) {
    const { p, me, run } = pierRound(8)
    run(7200, (t) => ({ steer: centre(p), go, hold: t < 0.98 }))
    expect(me.score).toBe(72)
    expect(p.tries).toBe(0)
    return { chain: p.saddle?.chain, penalty: me.secondary }
  }
  const clean = ride(1), miss = ride(-1)
  expect(clean.chain).toBe(1)
  expect(miss.chain).toBe(0)
  expect(clean.penalty).toBeGreaterThan(miss.penalty)
})

it('loads the actuator, snaps upwards and stops the empty machine', () => {
  const { p, w, g, run } = pierRound(8)
  const heights: number[] = []
  run(7400, (t) => {
    if (t > 5 && t < 7.2) heights.push(bullFrame(w, p, g.now).lift ?? 0)
    return { steer: centre(p) }
  })
  expect(Math.min(...heights)).toBeLessThan(-0.04)
  expect(Math.max(...heights)).toBeGreaterThan(0.085)
  run(1400, () => ({ steer: 1 }))
  expect(p.finish).toBe(1)
  expect(bullFrame(w, p, g.now)).toEqual({ pitch: 0, roll: 0 })
})

it('spills on the mat with an impact, rolls onto a knee and pushes off to remount', () => {
  const { p, run } = pierRound(8)
  run(900, () => ({ steer: -1 }))
  const start = p.until - 2600
  const spill = (ms: number) => tossFrame(p, start + ms)
  expect(spill(330).lift).toBeGreaterThan(0.3)
  expect(spill(740).impact).toBeGreaterThan(0.25)
  expect(Math.abs(spill(960).tilt)).toBeGreaterThan(0.58)
  expect(spill(1340).lift).toBeLessThan(-0.45)
  expect(spill(1740).rise).toBeGreaterThan(0.15)
  expect(spill(2300).lift).toBeGreaterThan(-0.05)
  expect(spill(2600).x).toBeCloseTo(0)
  expect(tossFrame(p, start + 330, true).pull).toBe(0)
})

it.each([0, 1, 2])('telegraphs each hit early enough to react, then catches the same hit on program %i', (variant) => {
  const { p, run, me, w } = pierRound(8, 1, variant)
  const heard = new Set<number>()
  run(60000, (t) => {
    const b = nextBuck(w, t)
    if (b && !heard.has(b.id)) {
      heard.add(b.id)
      expect(b.due - t).toBeGreaterThan(0.9)
    }
    return { steer: centre(p), go: b?.lean ?? 0 }
  })
  expect(heard.size).toBeGreaterThan(14)
  expect(p.saddle?.clean).toBe(heard.size)
  expect(me.score).toBe(600)
})

it('holds the preloaded motor, warning and grip still through a patrol interruption', () => {
  const { w, g, p, run, t } = pierRound(8)
  run(5730, seconds => ({ steer: centre(p), go: 1, hold: seconds > 5.4 }))
  const before = structuredClone([p.saddle, p.energy, p.extra, bullFrame(w, p, g.now)])
  t.raid.begin()
  expect(w.step).toBe('squad')
  w.raid!.until = g.now + 100
  for (let n = 0; n < 500 && w.raid; n++) g.advance(g.now + 50)
  expect(w.step).toBe('activity')
  expect([p.saddle, p.energy, p.extra, bullFrame(w, p, g.now)]).toEqual(before)
  run(940, () => ({ steer: centre(p), go: 1 }))
  expect(p.saddle?.chain).toBe(1)
})

it('keeps both hands on the moving strap and pivots an unseated rider at the hips', async () => {
  const { p, w, g, run } = pierRound(8)
  const a = await actorFor('Brandon')
  a.fit([])
  const body = new Group()
  body.add(a.root)
  const point = (joint: string) => a.j[joint].getWorldPosition(new Vector3())
  run(5700, () => ({ steer: centre(p) }))
  run(800, () => ({ steer: centre(p), hold: true, go: 1 }))
  const frame = bullFrame(w, p, g.now)
  a.animate(6.5, 'bull')
  ridePose(a, body, p, frame, undefined, false)
  const mount = new Group()
  moveMachine(mount, frame, false)
  for (const hand of ['L', 'R']) {
    const strap = mount.localToWorld(new Vector3(hand === 'L' ? 0.09 : -0.09, 0.531, 0.304))
    strap.x += p.x
    strap.z += p.z
    expect(point('hand' + hand).distanceTo(strap)).toBeLessThan(0.165)
  }
  run(1700, () => ({ steer: 1 }))
  const off = tossFrame(p, p.until - 1560)
  a.animate(8.2, 'bull')
  ridePose(a, body, p, frame, off, false)
  expect(point('pelvis').y).toBeGreaterThan(0.69)
  expect(point('pelvis').y).toBeLessThan(1.09)
  expect(Math.abs(point('pelvis').x - p.x)).toBeLessThan(1.3)
  for (const joint of ['head', 'handL', 'handR', 'footL', 'footR']) {
    expect(point(joint).y).toBeGreaterThan(0.61)
  }
})

it('keeps the coiled leather strap in one draw and reuses it after each remount', () => {
  const grip = riderStrap(new Group())
  const remount = riderStrap(new Group())
  expect(grip).toBeInstanceOf(Mesh)
  expect(grip.geometry).toBe(remount.geometry)
  const bounds = new Box3().setFromObject(grip)
  for (const side of [-1, 1])
    expect(bounds.containsPoint(new Vector3(0.074 * side, -0.09, 0))).toBe(true)
  expect(grip.castShadow).toBe(false)
})

it('moves every saddle independently in three draws and releases the arena buffers on exit', () => {
  const arena = new Group(), body = new Group(), trim = new Group(), strap = new Group()
  const mounts = Array.from({ length: 6 }, (_, i) => {
    const pivot = new Group()
    pivot.position.set(i * 4, 1.2, 0)
    arena.add(pivot)
    return pivot
  })
  harness(body, trim)
  box(strap, 0x674432, 0, 0.4, 0.3, 0.3, 0.1, 0.2)
  const motors = mountBulls(arena, mounts, body, trim, strap)
  const batches: InstancedMesh[] = []
  arena.traverse(o => { if (o instanceof InstancedMesh) batches.push(o) })
  expect(batches).toHaveLength(3)
  const [shells, ribbons, ropes] = batches
  for (const [i, pivot] of mounts.entries())
    moveMachine(pivot, { pitch: i * 0.07, roll: i * -0.12, lift: i * 0.03 }, false)
  motors.update(2)
  expect(ropes.count).toBe(5)
  const matrix = new Matrix4()
  for (const [i, pivot] of mounts.entries()) {
    for (const layer of [shells, ribbons, ropes]) {
      if (layer === ropes && i === 2) continue
      layer.getMatrixAt(layer === ropes && i > 2 ? i - 1 : i, matrix)
      expect(matrix.elements).toEqual(pivot.matrix.elements.map(Math.fround))
    }
  }
  motors.update(-1)
  expect(ropes.count).toBe(6)
  let released = 0
  for (const o of batches) o.geometry.addEventListener('dispose', () => released++)
  motors.dispose()
  expect(released).toBe(3)
})

it('shows the same fore/aft warning on the horn plate even with reduced movement', () => {
  const { w, p } = pierRound(8)
  const arena = new Group()
  const show = ringShow(arena)
  const bull = new Group()
  arena.add(bull)
  const arrow = show.signal
  let draws = 0
  arena.traverse((o) => { if (o instanceof Mesh) draws++ })
  expect(draws).toBeLessThan(12)
  expect(show.update(w, p, bull, w.goal + 5370, true)).toBe('buck-forward')
  expect(show.update(w, p, bull, w.goal + 5480, true)).toBeFalsy()
  expect(arrow.visible).toBe(true)
  expect(arrow.parent).toBe(bull)
  const forward = arrow.quaternion.clone()
  const next = Array.from({ length: 160 }, (_, i) => 8 + i * 0.1)
    .find((t) => nextBuck(w, t)?.lean === -1)!
  expect(show.update(w, p, bull, w.goal + next * 1000, true)).toBe('buck-back')
  expect(arrow.visible).toBe(true)
  expect(arrow.quaternion.angleTo(forward)).toBeGreaterThan(3)
  p.finish = 1
  expect(show.update(w, p, bull, w.goal + next * 1000, true)).toBeFalsy()
  expect(arrow.visible).toBe(false)
  show.dispose()
  expect(arrow.children).toHaveLength(0)
})
