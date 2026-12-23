import * as T from 'three'
import { it, expect } from 'vitest'
import { practice } from '../shared/festival/index'
import { names } from '../shared/data'
import skate from '../shared/festival/skate'
import { groundAt, hitWall, surfaces } from '../shared/festival/park-layout'
import { skateRider } from '../src/festival/skate-rider'
import { Arena } from '../src/festival/sports-art'
import { actorFor } from './cast-fixture'

type Frame = Parameters<typeof skateRider>[1]
async function stageRide(w: number, h: number) {
  const m = practice(63, skate.duration)
  m.people.forEach((a, i) => {
    a.bot = false
    a.active = i === 0
  })
  const d = skate.init(m),
    p = d.riders[0],
    a = m.people[0]
  const f = {
    actors: [await actorFor(names[0])],
    low: w < 540,
    me: 0,
    s: { players: [] },
    event: { elapsed: 0, data: d },
    time: 0,
    w,
    h,
  } as unknown as Frame
  const stage = new Arena(f, 0)
  const rider = skateRider(stage, f, 0)
  const board = rider.ride.getObjectByName('trucks')!,
    head = rider.ride.getObjectByName('head')!
  const cam = stage.cam
  function pose(t: number, first = false) {
    f.firstPerson = first
    f.event.elapsed = f.time = t
    rider.draw(f, p)
    cam.updateWorldMatrix(true, true)
    const eye = cam.getWorldPosition(new T.Vector3())
    const center = board.getWorldPosition(new T.Vector3())
    const crown = head.localToWorld(new T.Vector3(0, 0.19, 0))
    return { eye, center, foot: center.clone().project(cam), top: crown.project(cam) }
  }
  const cmd = (s: string) => skate.act(d, m, 0, s)
  const run = (dt: number, first = false) => {
    m.elapsed += dt
    skate.tick(d, m, dt / 1000)
    return pose(m.elapsed, first)
  }
  return {
    p,
    a,
    cmd,
    run,
    pose,
    stage,
    board,
    rider,
    dispose() {
      rider.dispose()
      stage.dispose()
    },
  }
}

it.each([
  [390, 796],
  [1280, 720],
])('keeps a full halfpipe run visible through both turns on %i x %i', async (w, h) => {
  const { a, p, run, cmd, dispose } = await stageRide(w, h)
  const issues: Record<string, number[]> = {}
  const note = (name: string, i: number) => {
    ;(issues[name] ??= []).push(40 * i)
  }
  for (const spot of [3, 9]) {
    cmd('spot:' + spot)
    a.pad.go = 1
    for (let i = 0; i < 235; i++) {
      const { eye, center, foot, top } = run(40)
      if (!Number.isFinite(foot.y) || foot.z > 1 || foot.y < -0.84 || Math.abs(foot.x) > 0.92)
        note('lost board', i)
      if (top.y > 0.83 || Math.abs(top.x) > 0.92) note('lost head', i)
      if (groundAt(eye.x, eye.z).h + 0.31 > eye.y) note('buried camera', i)
      for (let j = 1; j < 52; j++) {
        const p = eye.clone().lerp(center, j / 52)
        const g = groundAt(p.x, p.z)
        const edge =
          g.part?.kind === 'pipe' ? Math.min(Math.abs(g.d), Math.abs(g.d + 10 * g.part.size)) : Infinity
        const rail = edge < 0.081 ? g.part!.h(g.d > -5 ? 0 : -10 * g.part!.size) + 0.142 : -1
        if (Math.max(g.h, rail) > p.y) {
          note('hidden behind pipe', i)
          break
        }
      }
      if (p.vert && center.y < groundAt(center.x, center.z).h - 0.04) note('underground', i)
    }
  }
  dispose()
  expect(
    Object.fromEntries(Object.entries(issues).map(([k, a]) => [k, [a.length, ...a.slice(0, 3)]])),
  ).toEqual({})
})
it('holds a clear view when a wall sign or fence would stand between the camera and the player', async () => {
  const { p, pose, dispose } = await stageRide(844, 350)
  for (const yaw of [0, 1.57, 3.14, -1.57]) {
    const x = -43.28 * Math.sign(Math.round(Math.sin(yaw))),
      z = 62.15 * Math.sign(Math.round(Math.cos(yaw)))
    Object.assign(p, { x, z, y: groundAt(x, z).h, yaw, speed: 5 })
    const { foot, eye, top } = pose(5300)
    expect(hitWall(eye.x, eye.z, 0.05), 'camera behind the border fence').toBe(false)
    expect(top.y).toBeLessThan(0.86)
    expect(foot.y).toBeGreaterThan(-0.88)
  }
  dispose()
})

it.each([1, -1])(
  'first-person knees follow the rider instead of stretching through the board, stance %i',
  async (stance) => {
    const { p, rider, board, dispose, pose } = await stageRide(390, 796)
    Object.assign(p, {
      x: 10,
      z: 60,
      air: true,
      stance,
      y: 1.6,
      speed: 8.4,
      takeoff: 5000,
      began: 5020,
      move: 'kick',
      power: 1,
    })
    const legs = rider.ride.children[0]
    for (const ms of [5020, 5190, 5330, 5500, 5710]) {
      if (ms > 5400) Object.assign(p, { grab: 'Indy', catchAt: 5440 })
      const { foot } = pose(ms, true)
      expect(Math.abs(foot.x)).toBeLessThan(0.73)
      expect(foot.y).toBeGreaterThan(-0.82)
      for (const [n, side] of ['L', 'R'].entries()) {
        const shoe = legs.children[n * 3],
          calf = legs.children[n * 3 + 1],
          thigh = legs.children[n * 3 + 2]
        const knee = rider.ride.getObjectByName('shin' + side)!
        const hip = rider.ride.getObjectByName('thigh' + side)!
        const at = (o: T.Object3D, y = 0) => o.localToWorld(new T.Vector3(0, y, 0))
        expect(at(thigh).distanceTo(at(knee)), 'knee ' + side).toBeLessThan(0.026)
        expect(at(thigh, 1).distanceTo(at(hip)), 'hip ' + side).toBeLessThan(0.026)
        expect(at(calf, 1).distanceTo(at(thigh))).toBeLessThan(0.01)
        expect(board.worldToLocal(at(shoe)).y).toBeGreaterThan(-0.01)
      }
    }
    dispose()
  },
)

it.each([
  [390, 796],
  [1280, 720],
])('keeps the grabbing forearm bent at the cast elbow in first person at %ipx', async (w, h) => {
  const { p, rider, stage, dispose, pose } = await stageRide(w, h)
  Object.assign(p, {
    x: 10,
    z: 60,
    air: true,
    y: 1.6,
    speed: 8.4,
    takeoff: 5000,
    began: 5020,
    move: 'kick',
    power: 1,
    catchAt: 5440,
  })
  for (const stance of [1, -1]) {
    for (const grab of ['Indy', 'Melon', 'Nosegrab', 'Tailgrab']) {
      Object.assign(p, { stance, grab })
      pose(5710, true)
      const back = grab === 'Indy' || grab === 'Tailgrab'
      const side = back === stance > 0 ? 'R' : 'L'
      const arm = stage.cam.children[0].children[side === 'R' ? 3 : 1]
      const elbow = rider.ride.getObjectByName('forearm' + side)!.getWorldPosition(new T.Vector3())
      expect(arm.scale.y, grab).toBeLessThan(0.48)
      expect(arm.localToWorld(new T.Vector3(0, -1, 0)).distanceTo(elbow), grab).toBeLessThan(0.025)
    }
  }
  dispose()
})

it('keeps every wheel above the solid top of the picnic box in both views', async () => {
  const { p, board, pose, dispose } = await stageRide(390, 796)
  const box = surfaces.find((q) => q.name === 'Picnic box')!
  Object.assign(p, { x: -28, z: 1.35, y: 0.61, grind: box.id, railAt: 500 })
  for (const first of [false, true]) {
    for (const style of ['50-50', 'Boardslide', 'Nosegrind', '5-0 grind']) {
      p.style = style
      p.slide = style === 'Boardslide' ? Math.PI / 2 : 0
      pose(1200, first)
      const heights: number[] = []
      for (const x of [-0.102, 0.102]) {
        for (const z of [-0.241, 0.241]) {
          const hub = board.localToWorld(new T.Vector3(x, -0.064, z))
          heights.push(hub.y - 0.047)
        }
      }
      expect(Math.min(...heights), style).toBeGreaterThanOrEqual(0.609)
      expect(Math.min(...heights), style).toBeLessThan(0.63)
    }
  }
  dispose()
})

it.each([1, -1])('pivots the sliding end on the rail in stance %i', async (stance) => {
  const { p, board, pose, dispose } = await stageRide(1280, 720)
  const rail = surfaces.find((q) => q.name === 'Flat bar' && q.x === -28)!
  for (const end of [1, -1]) {
    Object.assign(p, {
      x: -28 - 0.4 * end,
      y: 0.646,
      z: -21,
      stance,
      grind: rail.id,
      railAt: 500,
      style: end === 1 ? 'Noseslide' : 'Tailslide',
      slide: -Math.PI / 2,
    })
    for (const first of [false, true]) {
      pose(1200, first)
      const pivot = board.localToWorld(new T.Vector3(0, 0.011, -0.408 * end * stance))
      expect(Math.abs(pivot.x + 28)).toBeLessThan(0.028)
      expect(Math.abs(pivot.y - 0.646)).toBeLessThan(0.014)
    }
  }
  dispose()
})

it('keeps the wheels on the outside of the curved transition during a diagonal carve', async () => {
  const { p, board, pose, dispose } = await stageRide(844, 350)
  for (const z of [-8.6, -7.2, -6.7, -14.7, -14.1]) {
    Object.assign(p, { x: 0, z, y: groundAt(0, z).h, yaw: Math.PI - 0.61, lean: -0.43 })
    pose(1400)
    const heights: number[] = []
    for (const x of [-0.102, 0.102]) {
      for (const d of [-0.241, 0.241]) {
        const hub = board.localToWorld(new T.Vector3(x, -0.064, d))
        const floor = groundAt(hub.x, hub.z).h
        const diff = groundAt(hub.x, hub.z + 0.01).h - groundAt(hub.x, hub.z - 0.01).h
        heights.push((hub.y - floor) / Math.hypot(1, diff / 0.02) - 0.047)
      }
    }
    // The rendered slabs sit 12 mm above the simulation bed.
    expect(Math.min(...heights), 'z = ' + z).toBeGreaterThan(0.007)
    expect(Math.min(...heights), 'z = ' + z).toBeLessThan(0.021)
  }
  dispose()
})
