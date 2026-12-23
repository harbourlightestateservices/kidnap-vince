import { expect, it } from 'vitest'
import * as T from 'three'
import { controls, drivingRig, BumperDriver } from '../src/festival/bumper-scene'
import { ModelKit } from '../src/festival/kit'
import { actorFor, skinned } from './cast-fixture'
import { names } from '../shared/data'
import create from '../src/festival/bumper'
import type { BasinFrame } from '../src/festival/bumper-art'
import bumper from '../shared/festival/bumper'
import { practice } from '../shared/festival/index'

// Measure the actual mesh in wrist space. The cast has different palms
// and finger lengths, so a wrist near the wheel alone can miss the rim.
function handCentre(mesh: T.SkinnedMesh, side: string) {
  const bone = mesh.skeleton.bones.findIndex((b) => b.name === 'hand' + side)
  const joints = mesh.geometry.getAttribute('skinIndex'),
    position = mesh.geometry.getAttribute('position')
  const v = new T.Vector3(),
    centre = new T.Vector3()
  let count = 0
  for (let i = 0; i < joints.count; i++)
    if (joints.getX(i) === bone) {
      centre.add(v.fromBufferAttribute(position, i))
      count++
    }
  expect(count).toBeGreaterThan(120)
  return centre
    .divideScalar(count)
    .applyMatrix4(mesh.bindMatrix)
    .applyMatrix4(mesh.skeleton.boneInverses[bone])
}

it.each(names)(
  'keeps both of %s’s hands on the steering rim, then restores their street rig',
  async (name) => {
    const actor = await actorFor(name)
    actor.fit([], 0)
    const original = skinned(actor).map((o) => o.geometry.getAttribute('skinWeight'))
    const mesh = skinned(actor).find((o) => o.name !== 'Wardrobe')!
    const hands = [handCentre(mesh, 'L'), handCentre(mesh, 'R')]
    const kit = new ModelKit(),
      seat = new T.Group()
    seat.position.set(2, 0.64, -5)
    seat.rotation.set(0.07, 1.4, -0.15)
    const driver = new BumperDriver(seat, kit, { actors: [actor], low: true } as unknown as BasinFrame, 0)
    const dist: number[] = [],
      gap: number[] = []
    for (const turn of [0, 1, -1]) {
      for (const lean of [-0.76, 0, 1]) {
        driver.draw(1, turn, lean, 0, true)
        for (const side of [1, -1]) {
          const wrist = driver.pivot.getObjectByName(side > 0 ? 'handL' : 'handR')!
          const point = seat.worldToLocal(wrist.getWorldPosition(new T.Vector3()))
          const rim = new T.Vector3(-0.197 * side, 0, 0).applyEuler(new T.Euler(-0.568, 0, -turn * 0.851))
          rim.add(new T.Vector3(0, 0.921, -0.344))
          dist.push(point.distanceTo(rim))
          const palm = wrist.localToWorld(hands[side === 1 ? 0 : 1].clone())
          gap.push(seat.worldToLocal(palm).distanceTo(rim))
        }
      }
    }
    expect(Math.max(...dist)).toBeLessThan(0.121)
    expect(Math.max(...gap)).toBeLessThan(0.026)
    driver.draw(1.2, 0.1, 0, 0, false)
    driver.dispose()
    kit.dispose()
    skinned(actor).forEach((o, i) => expect(o.geometry.getAttribute('skinWeight') === original[i]).toBe(true))
  },
)

it.each([
  [320, 510],
  [390, 788],
  [568, 263],
  [1360, 748],
])('keeps separate brace, boost and steering zones on %i x %i', (w, h) => {
  const f = { w, h } as BasinFrame
  const { stick, trigger, brace, pedal } = controls(f)
  expect(brace.r).toBeGreaterThanOrEqual(24)
  for (const pad of [stick, trigger])
    expect(Math.hypot(pad.x - brace.x, pad.y - brace.y)).toBeGreaterThan(pad.r + brace.r + 7)
  expect(brace.y + brace.r).toBeLessThan(pedal.y - 5)
  expect(brace.x - brace.r).toBeGreaterThan(0)
})

it('uses one-shot braces on F and touch, clears steering on a menu and counters a perfect block immediately', () => {
  const view = create()
  const inputs: string[] = [],
    axes: number[][] = []
  const d = bumper.init(practice(15, bumper.duration, 659))
  const f = {
    w: 390,
    h: 789,
    time: 5000,
    event: { data: d },
    touch: true,
    me: 0,
    send: (s: string) => inputs.push(s),
    axis: (x: number, y: number) => axes.push([x, y]),
    sound: () => {},
  } as unknown as BasinFrame
  view.key!(f, 'KeyF', true)
  view.key!(f, 'KeyF', false)
  expect(inputs).toEqual(['brace'])
  // A server-confirmed deflection can refund the charge faster than the debounce.
  f.time += 110
  d.cars[0].ready = f.time
  d.events = [{ id: 1, kind: 'block', from: 0, to: 1, x: 0, z: 0, at: f.time, perfect: true }]
  view.key!(f, 'Space', true)
  expect(inputs).toEqual(['brace', 'boost'])
  f.time += 4200
  const { brace, stick } = controls(f)
  view.pointer!(f, { id: 1, type: 'down', x: stick.x + stick.r * 0.6, y: stick.y })
  view.pointer!(f, { id: 2, type: 'down', x: brace.x, y: brace.y })
  expect(axes.at(-1)![0]).toBeGreaterThan(0.5)
  expect(inputs.at(-1)).toBe('brace')
  f.interrupted = true
  view.cancelInputs!(f)
  f.time += 2000
  view.key!(f, 'Space', true)
  view.pointer!(f, { id: 3, type: 'down', x: brace.x, y: brace.y })
  expect(axes.at(-1)).toEqual([0, 0])
  expect(inputs).toEqual(['brace', 'boost', 'brace'])
  view.dispose?.()
})

it('reduces the distant rig without changing the driver used for street and close-ups', () => {
  const full = new T.BufferGeometry()
  const pos: number[] = [],
    colors: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    idx: number[] = []
  for (let n = 0; n < 2202; n++) {
    const off = (n % 2) * 0.001
    pos.push(off, 0, 0, 1 + off, 0, 0, off, 1, 0)
    for (let v = 0; v < 3; v++) {
      colors.push(71, 171, 188)
      joints.push(n < 1100 ? 0 : 1, 0, 0, 0)
      weights.push(1, 0, 0, 0)
      idx.push(n * 3 + v)
    }
  }
  full.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  full.setAttribute('color', new T.Uint8BufferAttribute(colors, 3, true))
  full.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  full.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  full.setIndex(idx)
  full.setDrawRange(0, idx.length - 3)
  const small = drivingRig(full, true)
  expect(small).not.toBe(full)
  expect(small.getAttribute('position').count).toBe(6)
  expect(small.getAttribute('color').normalized).toBe(true)
  expect(small.getAttribute('color').getY(0)).toBeCloseTo(171 / 255, 6)
  expect(small.getAttribute('skinIndex').getX(3)).toBe(1)
  expect(small.index!.count).toBe(full.drawRange.count)
  small.getAttribute('position').setX(0, 42)
  expect(full.getAttribute('position').getX(0)).toBe(0)
  expect(full.index!.count).toBe(idx.length)
  expect(full.getAttribute('position').count).toBe(6606)
  small.dispose()
  full.dispose()
})

it('leaves stand-ins and unskinned extras on their shared geometry', () => {
  const g = new T.BoxGeometry(1, 1, 1)
  expect(drivingRig(g, false)).toBe(g)
  g.dispose()
})
