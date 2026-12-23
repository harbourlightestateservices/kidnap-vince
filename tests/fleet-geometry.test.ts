import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MotorPool } from '../src/fleet'
import { RoadMotion } from '../src/road-motion'
import { Mountain } from '../src/mountain'
import { setupFleet } from '../shared/fleet'
import { rideHandling } from '../shared/road'
import { setup } from './city-helper'

// Only number plates require a DOM. Use the same body triangulation,
// instancing and pivot transforms as the rendered fleet.
vi.mock('../src/town', async (load) => ({
  ...(await load<typeof import('../src/town')>()),
  plate: () => new T.Mesh(),
}))

it.each(rideHandling.map((_, i) => i))('ride %i has articulated hubs and repairable bodywork', async (id) => {
  const { w } = setup()
  setupFleet(w, id)
  const scene = new T.Scene(),
    van = new T.Group()
  scene.add(van)
  const pool = new MotorPool(scene)
  const motion = new RoadMotion(scene)
  if (!id) {
    const bytes = readFileSync('public/world/panel-van.glb')
    van.add((await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene)
  }
  const car = w.van
  Object.assign(car, { x: 490, z: -149, speed: 9, yaw: 0, steering: 0.8 })
  van.position.set(car.x, 0.008, car.z)
  function frame(ms: number) {
    pool.update(w, 16, 1)
    motion.update(w, van, pool.models, 16, ms, 0, false, false)
  }
  frame(0)
  const g = id ? pool.models[0] : van
  const shell = g.getObjectByName('Body') as T.Mesh
  expect(shell?.isMesh).toBe(true)
  const attr = shell.geometry.attributes.position
  const original = attr.array.slice()
  const hubs: T.Object3D[] = []
  g.traverse((o) => {
    if (/^Wheel[0-3]$/.test(o.name)) hubs.push(o)
  })
  expect(hubs.length).toBe(id === 2 || id === 7 ? 2 : 4)
  const rideHeights = hubs.map((hub) => hub.position.y)
  Object.assign(car, { damage: 70, dents: [70, 0, 0, 0] })
  for (let ms = 16; ms <= 320; ms += 16) frame(ms)
  expect(g.rotation.z * Math.sign(rideHandling[id].roll)).toBeGreaterThan(0.005)
  const pos = new T.Vector3()
  hubs.forEach((hub, j) => {
    hub.getWorldPosition(pos)
    expect(pos.y).toBeCloseTo(rideHeights[j] + 0.008, 3)
  })
  expect(attr.array.some((x, j) => Math.abs(x - original[j]) > 0.01)).toBe(true)
  expect(attr.array.every(Number.isFinite)).toBe(true)
  delete car.damage
  delete car.dents
  frame(336)
  expect(attr.array.every((x, j) => original[j] === x)).toBe(true)

  // The separate lamp batch must stay on the rear panel when the
  // mountain render pass raises and pitches each real ride.
  function lamp() {
    const lights = scene.children.find(
      (o) => o instanceof T.InstancedMesh && o.visible && o.geometry instanceof T.BoxGeometry,
    ) as T.InstancedMesh
    const pose = new T.Matrix4()
    lights.getMatrixAt(0, pose)
    return g.worldToLocal(new T.Vector3().setFromMatrixPosition(pose))
  }
  car.braking = true
  frame(352)
  const baseline = lamp()
  expect(baseline.z).toBeGreaterThan(rideHandling[id].halfLength * 0.7)
  Object.assign(car, { x: 468, z: -577 })
  if (!id) van.position.set(car.x, 0.008, car.z)
  frame(368)
  const hill = new Mountain()
  hill.raise(scene, new T.Group(), new T.DirectionalLight(), van, pool.models)
  try {
    expect(lamp().distanceTo(baseline)).toBeLessThan(0.001)
  } finally {
    hill.restore()
  }
})
