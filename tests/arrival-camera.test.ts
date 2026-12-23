import { it, expect } from 'vitest'
import * as T from 'three'
import { pursuitCamera } from '../src/getaway'
import { cityEntrances, rollout } from '../shared/getaway'
import type { World } from '../shared/sim'

// Both kinds of service yard have a sign over the opening and a narrow
// upright on either side. Check the line from the lens to the real van.
it.each([390 / 844, 1360 / 800, 844 / 390])(
  'keeps the SWAT lights and windscreen clear of the gate at aspect %d',
  (aspect) => {
    for (const launch of [cityEntrances[0], cityEntrances.at(-1)!]) {
      const obstacles = [
        [-2.31, 3.06, -1.38, 2.31, 4.16, -0.96],
        [-5.78, 3.4, -1.27, 5.78, 3.63, -1.07],
        ...[-5.6, 5.6].map((x) => [x - 0.16, 0, -1.39, x + 0.16, 3.5, -0.85]),
      ].map(
        ([x, y, z, u, v, t]) =>
          new T.Box3(
            new T.Vector3(launch.x + x, y, launch.z + z),
            new T.Vector3(launch.x + u, v, launch.z + t),
          ),
      )
      for (const dir of [-1, 1]) {
        const cam = new T.PerspectiveCamera(70, aspect, 0.03, 500)
        for (let ms = 1200; ms < 4550; ms += 50) {
          const van = rollout(launch, dir, (ms - 1150) / 3450)
          const w = {
            ride: 0,
            people: [{ seat: 0 }],
            fleet: [{ x: 50, z: -34, yaw: 0 }],
            raid: {
              started: 0,
              searchAt: 5500,
              pursuit: { police: [van], roads: [{ launch, dir }] },
            },
          } as unknown as World
          pursuitCamera(cam, w, 0, ms, false)
          cam.updateMatrixWorld()
          for (const y of [0.7, 1.45, 2.65]) {
            const target = new T.Vector3(van.x, y, van.z)
            const v = target.clone().sub(cam.position)
            const gap = v.length()
            const ray = new T.Ray(cam.position, v.normalize())
            for (const gate of obstacles) {
              const hit = ray.intersectBox(gate, new T.Vector3())
              if (hit && hit.distanceTo(cam.position) < gap)
                throw Error('Gate blocks the van at ' + ms + ' ms on turn ' + dir + ', height ' + y)
            }
            const p = target.project(cam)
            expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(0.8)
          }
        }
      }
    }
  },
)

it('puts each patrol on its own ramp, turning its wheels only as it travels', async () => {
  const { buildTransport } = await import('../src/raid')
  const { drivewayHeight } = await import('../shared/getaway')
  const unit = buildTransport('van')
  const launch = cityEntrances.at(-1)!
  const van = { ...rollout(launch, 1, 0), speed: 0, slide: 0 }
  const r = {
    started: 0,
    searchAt: 5200,
    mode: 'van',
    pursuit: {
      kind: 'road',
      police: [{ ...van, x: 9 }, van],
      roads: [
        { launch: cityEntrances[0], dir: -1 },
        { launch, dir: 1 },
      ],
    },
  } as unknown as import('../shared/raid').RaidState
  unit.update(r, 0, false, 1)
  expect(unit.root.position.x).toBeCloseTo(van.x)
  expect(unit.root.position.y).toBeCloseTo(drivewayHeight(van.z, launch))
  const wheel = unit.root.getObjectByName('Patrol wheel')!
  const angle = wheel.rotation.x
  unit.update(r, 900, false, 1)
  expect(wheel.rotation.x).toBe(angle)
  van.z += 0.509
  unit.update(r, 1210, false, 1)
  expect(wheel.rotation.x).toBeCloseTo(angle - 1)
  Object.assign(van, rollout(launch, 1, 1))
  unit.update(r, 4900, false, 1)
  expect(unit.root.position.y).toBeCloseTo(drivewayHeight(van.z, launch))
  const stop = wheel.rotation.x
  unit.update(r, 6000, false, 1)
  expect(wheel.rotation.x).toBe(stop)
  van.x += 2
  unit.update(r, 6100, true, 1)
  expect(wheel.rotation.x).toBe(0)
})

it.each([390 / 844, 844 / 390, 1366 / 768])(
  'keeps the exterior camera out of the player van throughout the pullback at %d',
  (aspect) => {
    const van = { x: 559, z: -43, yaw: -Math.PI / 2 }
    for (const seat of [0, 3, 5])
      for (const reduced of [false, true]) {
        const w = {
          ride: 0,
          people: [{ seat }],
          fleet: [van],
          raid: { started: 100, searchAt: 5600, pursuit: { police: [van], roads: [{}] } },
        } as unknown as World
        const s = Math.sin(van.yaw),
          c = Math.cos(van.yaw)
        for (let ms = 0; ms <= 5500; ms += 25) {
          if (ms >= 1200 && ms < 4550) continue
          const cam = new T.PerspectiveCamera(70, aspect, 0.03, 500)
          cam.rotation.order = 'YXZ'
          cam.position.set(van.x + (seat - 2) * 0.46, 1.87, van.z + 0.48)
          cam.rotation.set(0.32, 1.13 - van.yaw, 0)
          const position = cam.position.clone(),
            rot = cam.quaternion.clone()
          pursuitCamera(cam, w, 0, ms + 100, reduced)
          if (ms >= 5500) {
            expect(cam.position.equals(position) && cam.quaternion.equals(rot)).toBe(true)
            continue
          }
          const gap = (cam.position.z - van.z) * c - (cam.position.x - van.x) * s
          if (gap < 4.5 || cam.position.y < 3)
            throw Error('Roof or rear window fills frame at ' + ms + ' ms, gap ' + gap + ' m')
          cam.updateMatrixWorld()
          for (const side of [-1.05, 1.05]) {
            const corner = new T.Vector3(
              van.x + c * side - s * 2.1,
              2.35,
              van.z + s * side + c * 2.1,
            ).project(cam)
            if (Math.abs(corner.x) > 1 || Math.abs(corner.y) > 0.93)
              throw Error('Van missing at ' + ms + ' ms ' + corner.toArray())
          }
        }
      }
  },
)
