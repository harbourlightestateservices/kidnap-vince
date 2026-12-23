import { it, expect } from 'vitest'
import * as T from 'three'
import { setup } from './city-helper'
import { RoadMotion, chassis, seatRecoil } from '../src/road-motion'
import { roadReadout } from '../src/road-readout'
import { Bindings } from '../src/bindings'
import { Mountain } from '../src/mountain'
import type { Body } from '../shared/sim'

function van() {
  const { w } = setup()
  const scene = new T.Scene()
  const car = new T.Group()
  scene.add(car)
  const view = new RoadMotion(scene)
  const skin = new T.Mesh(new T.BoxGeometry(2.18, 1.4, 5.48, 5, 4, 8).translate(0, 1, 0))
  skin.name = 'Body'
  car.add(skin)
  const wheels = [-1, 1, -1, 1].map((side, i) => {
    const wheel = new T.Group()
    wheel.position.set(side, 0.415, i >= 2 ? 1.78 : -1.85)
    wheel.name = 'Wheel' + i
    car.add(wheel)
    return wheel
  })
  const v = w.van
  Object.assign(v, { x: 330, z: -149, speed: 9, yaw: Math.PI / 2, steering: 0 })
  car.position.set(330, 0.008, -149)
  car.rotation.y = -Math.PI / 2
  const frame = (time: number, reduced = false) => view.update(w, car, [], 16, time, 0, reduced, false)
  frame(0)
  return { car, v, skin, wheels, frame, scene, w }
}

it('shows the appropriate recovery direction and follows reassigned steering and brake keys', () => {
  const keys = new Bindings()
  keys.rebind('KeyA', 'KeyL')
  keys.rebind('Space', 'KeyU')
  const { v } = van()
  v.drift = 0.8
  v.slide = -3.1
  const left = roadReadout(v, true, false, keys)
  expect(left?.status).toContain('L')
  expect(left?.status).toContain('left')
  expect(roadReadout(v, false, false, keys)?.status).not.toContain('left')
  v.slide = 1.8
  const right = roadReadout(v, true, true, keys)
  expect(right?.status).toContain('Steer right')
  expect(right?.fill).toBeLessThan(left!.fill)
  v.slide = 0.4
  expect(roadReadout(v, true, false, keys)).toBeUndefined()
  v.damage = 59
  expect(roadReadout(v, true, false, keys)?.status).toContain('Hold U')
  expect(roadReadout(v, true, true, keys)?.status).toContain('Hold Brake')
  expect(roadReadout(v, false, false, keys)?.status).not.toContain('Hold')
})

it('mounts brake lights on the same hill grade and crumpling rear panel as the van', () => {
  const { v, frame, car, scene } = van()
  const hill = new Mountain()
  Object.assign(v, { z: -577, yaw: 0, braking: true })
  car.position.z = v.z
  car.rotation.y = 0
  function lamp(time: number) {
    frame(time)
    hill.raise(scene, new T.Group(), new T.DirectionalLight(), car, [])
    try {
      const lights = scene.children.find(
        (o) => o instanceof T.InstancedMesh && o.visible && o.geometry instanceof T.BoxGeometry,
      ) as T.InstancedMesh
      const pose = new T.Matrix4()
      lights.getMatrixAt(0, pose)
      return car.worldToLocal(new T.Vector3().setFromMatrixPosition(pose))
    } finally {
      hill.restore()
    }
  }
  expect(lamp(16).y).toBeCloseTo(0.891, 3)
  expect(lamp(32).z).toBeCloseTo(2.78, 3)
  v.dents = [0, 0, 68, 0]
  expect(lamp(48).z).toBeLessThan(2.66)
  delete v.dents
  expect(lamp(64).z).toBeCloseTo(2.78, 3)
})

it('keeps all four contact patches planted under combined brake dive and roll', () => {
  const { car, v, wheels, frame } = van()
  v.steering = 1
  for (let t = 16; t <= 320; t += 16) {
    if (t > 192) v.speed -= 0.15
    frame(t)
  }
  expect(car.rotation.z).toBeGreaterThan(0.02)
  expect(car.rotation.x).toBeLessThan(-0.004)
  for (const wheel of wheels) {
    expect(wheel.getWorldPosition(new T.Vector3()).y).toBeCloseTo(0.423, 3)
  }
  expect(wheels[0].position.y).toBeGreaterThan(wheels[1].position.y + 0.025)
  frame(340, true)
  expect(wheels.every((o) => Math.abs(o.position.y - 0.415) < 0.001)).toBe(true)
})

it('crumples just the damaged end, leaves the wheel mounts alone and restores the original mesh after repair', () => {
  const { v, skin, wheels, frame } = van()
  const positions = skin.geometry.attributes.position
  const before = Array.from(positions.array)
  const wheelZ = wheels.map((o) => o.position.z)
  v.damage = 63
  v.dents = [63, 0, 0, 0]
  frame(16)
  const after = Array.from(positions.array)
  expect(Math.min(...after.filter((_, i) => i % 3 === 2))).toBeGreaterThan(-2.7)
  expect(after.filter((_, i) => before[3 * Math.floor(i / 3) + 2] > 0)).toEqual(
    before.filter((_, i) => before[3 * Math.floor(i / 3) + 2] > 0),
  )
  expect(wheels.map((o) => o.position.z)).toEqual(wheelZ)
  for (let n = 2; n < 5; n++) frame(n * 16)
  expect(Array.from(positions.array)).toEqual(after)
  delete v.damage
  delete v.dents
  frame(90)
  expect(Array.from(positions.array)).toEqual(before)
})

it('uses server impact direction after another snapshot has already damped the sideways velocity', () => {
  const v: Body = { x: 330, z: -149, speed: 0, yaw: 0 }
  const state = chassis(undefined, v, 1, 16, false, 999)
  Object.assign(v, { bumpAt: 1000, bump: 0.9, impactX: -0.91, impactZ: 0 })
  for (let age = 0; age < 80; age += 16) chassis(state, v, 1, 16, false, age)
  expect(state.lean.position).toBeLessThan(-0.003)
})

it('loads each axle separately when crossing a bridge joint', () => {
  const v: Body = { x: 454, z: -34, yaw: Math.PI / 2, speed: 9 }
  const s = chassis(undefined, v, 0, 16, false, 999)
  let highest = 0,
    up = 0,
    down = 0
  for (let t = 0; t < 135; t++) {
    v.x += 0.144
    chassis(s, v, 0, 16, false, 999)
    highest = Math.max(highest, s.heave.position)
    up = Math.max(up, s.pitch.position)
    down = Math.min(down, s.pitch.position)
  }
  expect(highest).toBeGreaterThan(0.003)
  expect(up).toBeGreaterThan(0.001)
  expect(down).toBeLessThan(-0.001)
})

it('recoils towards the windshield, turns with the occupied seat and settles without drift', () => {
  const v: Body = { x: 330, z: -149, yaw: Math.PI / 2, speed: 0, impactZ: 1.2, impactX: -0.5, bumpAt: 2000 }
  const first = new T.PerspectiveCamera(),
    settled = new T.PerspectiveCamera()
  seatRecoil(first, v, 2080)
  expect(first.position.x).toBeGreaterThan(0.05)
  expect(first.position.x).toBeLessThan(0.12)
  expect(first.position.z).toBeGreaterThan(0.02)
  seatRecoil(settled, v, 2600)
  expect(settled.position.length()).toBe(0)
})

it('replaces an old damaged panel after a fast repair and a new hit between renders', () => {
  const { v, skin, frame } = van()
  const z = skin.geometry.attributes.position
  const nose = Array.from({ length: z.count }, (_, i) => z.getZ(i))
  v.dents = [78, 0, 0, 0]
  frame(16)
  v.dents = [0, 0, 42, 0]
  frame(32)
  const after = Array.from({ length: z.count }, (_, i) => z.getZ(i))
  expect(Math.min(...after)).toBe(Math.min(...nose))
  expect(Math.max(...after)).toBeLessThan(Math.max(...nose))
})

it('batches surface ripples for swimmers and removes them on exit or reduced motion', () => {
  const { scene, w, frame } = van()
  const wake = () =>
    scene.children.find(
      (o) => o instanceof T.InstancedMesh && o.visible && o.geometry instanceof T.RingGeometry,
    ) as T.InstancedMesh | undefined
  Object.assign(w.people[1], { seat: -1, swimming: true, x: 714, z: -18, speed: 2 })
  frame(40)
  expect(wake()?.count).toBe(3)
  const m = new T.Matrix4()
  wake()!.getMatrixAt(0, m)
  expect(m.elements[13]).toBeCloseTo(-0.63, 2)
  frame(80, true)
  expect(wake()).toBeUndefined()
  delete w.people[1].swimming
  frame(120)
  expect(wake()).toBeUndefined()
})

it('shows clustered steam from a damaged engine and removes it on repair or reduced motion', () => {
  const { v, frame, scene } = van()
  const steam = () =>
    scene.children.some(
      (o) =>
        o instanceof T.InstancedMesh &&
        o.visible &&
        o.count > 0 &&
        o.geometry instanceof T.DodecahedronGeometry,
    )
  v.damage = 85
  v.dents = [85, 0, 0, 0]
  frame(400)
  expect(steam()).toBe(true)
  frame(410, true)
  expect(steam()).toBe(false)
  delete v.damage
  delete v.dents
  frame(420)
  expect(steam()).toBe(false)
})
