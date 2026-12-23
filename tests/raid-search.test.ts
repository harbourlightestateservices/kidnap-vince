import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { action, canWalk, dist, stopX, toward, type Point } from '../shared/sim'
import { doorway, inFront, landmarks } from '../shared/hiding'
import { clearRoute, insideBounds, officerSees } from '../shared/raid'
import { atPlaza } from './plaza'

function search(sus = 0, closet = false) {
  const g = new Game(64)
  for (const name of names) g.join(name, name)
  g.setup()
  g.open()
  const t = g.street!,
    w = t.w,
    p = w.people[0]
  atPlaza(t)
  t.party.end(true)
  // Keep the starting sightline open. The usual plaza bay is at (0, 0).
  Object.assign(w.van, { x: 0, z: -26 })
  const spot = landmarks().find((q) => q.kind === 'Closet' && q.x === stopX(1) - 8)!
  const start = closet ? { x: spot.x + 1.4, z: spot.z } : { x: 0, z: 1 }
  if (closet) {
    w.trip = w.stop = 1
    t.step('activity', 50000)
    Object.assign(w.van, { x: stopX(1) - 2, z: -31.4, yaw: Math.PI / 2 })
  }
  for (const [i, q] of w.people.entries()) Object.assign(q, start, { hiddenUntil: i ? 999999 : 0 })
  function advance(ms: number) {
    const end = g.now + ms
    while (g.now < end) g.advance(Math.min(g.now + 40, end))
  }
  let seq = 0
  function control(i: number, use: string, go = 0, sprint = false) {
    g.input(names[i], {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: ++seq, go, sprint, yaw: Math.PI, pitch: 0, steer: 0, use },
    })
  }
  advance(120)
  g.s.sus = sus
  t.raid.begin()
  const r = w.raid!
  function deploy() {
    advance(r.searchAt - g.now - 1)
    for (const [j, o] of r.officers.entries()) {
      const q = closet ? { x: stopX(1) + 5, z: -18 } : { x: -2 + j, z: -19 }
      Object.assign(o, q, { yaw: 0, deployed: true })
    }
  }
  function face(i: number, from: Point, to = p as Point) {
    expect(canWalk(from, w.van, w)).toBe(true)
    Object.assign(r.officers[i], from, { yaw: toward(from, to), deployed: true })
  }
  return { g, t, w, r, p, spot, advance, deploy, control, face }
}

it('radios a sighting to a flanker, then checks the last visible place without tracking through smoke', () => {
  const { w, r, p, deploy, face, advance, g } = search()
  deploy()
  face(0, { x: 0, z: -5 })
  face(1, { x: 4, z: -5 }, { x: 4, z: -9 })
  expect(officerSees(w, r.officers[0], p)).toBe(true)
  expect(officerSees(w, r.officers[1], p)).toBe(false)
  advance(40)
  expect(r.officers[0].task).toBe('pursue')
  expect(r.officers[1].task).toBe('flank')
  expect(r.clues?.[0]).toMatchObject({ x: 0, z: 1, kind: 'sight' })
  expect(r.exposure[0]).toBeGreaterThan(0)
  w.effects = [{ x: 0, z: -2, id: 28, start: g.now, end: g.now + 6000, owner: 0 }]
  Object.assign(p, { x: -4, z: 3, hiddenUntil: g.now + 6000 })
  const before = dist(r.officers[0], r.clues![0])
  advance(600)
  expect(r.clues?.[0]).toMatchObject({ x: 0, z: 1, kind: 'sight' })
  expect(dist(r.officers[0], r.clues![0])).toBeLessThan(before)
  expect(r.officers[0].task).toBe('check')
  expect(r.exposure[0]).toBe(0)
  advance(4900)
  expect(r.clues?.[0]).toBeUndefined()
})

it('can hear a ringing phone behind smoke without gaining vision through it', () => {
  const { w, r, p, deploy, face, advance, g } = search()
  deploy()
  Object.assign(p, { x: 4.5, z: 6, stance: 'crouch', phoneNoise: g.now + 800 })
  face(0, { x: 2, z: 6 })
  w.effects = [{ x: 3.5, z: 6, id: 28, start: g.now, end: g.now + 3600, owner: 0 }]
  advance(200)
  expect(r.hidden[0]).toBe(true)
  expect(r.spotted?.[0]).toBe(0)
  expect(r.exposure[0]).toBe(0)
  expect(r.clues?.[0]?.kind).toBe('phone')
  expect(r.officers[0].task).toBe('listen')
  advance(3200)
  expect(r.clues?.[0]).toBeUndefined()
})

it('escalates hearing with Group Sus while keeping a quiet crew safe', () => {
  const { g, r, p, deploy, face, advance } = search()
  deploy()
  face(0, { x: 0, z: -7 }, { x: 0, z: -9 })
  p.noisyUntil = g.now + 1000
  advance(40)
  expect(r.clues?.[0]).toBeUndefined()
  g.s.sus = 94
  advance(40)
  expect(r.clues?.[0]?.kind).toBe('noise')
  expect(r.exposure[0]).toBe(0)
  expect(r.tier).toBe(2)
})

it('gives the helicopter beam a grace period and lets a player duck below it', () => {
  const { r, p, deploy, advance, control } = search()
  deploy()
  r.mode = 'helicopter'
  r.approach = [
    { x: 0, z: -38 },
    { x: 0, z: -8 },
  ]
  r.landing = r.approach[1]
  advance(40)
  expect(r.lit?.[0]).toBeDefined()
  expect(r.exposure[0]).toBe(0)
  advance(400)
  expect(r.exposure[0]).toBeGreaterThan(0)
  control(0, 'crouch')
  advance(40)
  expect(p.stance).toBe('crouch')
  expect(r.lit?.[0]).toBeUndefined()
  expect(r.hidden[0]).toBe(true)
})

it('shows temporary sprint prints, only follows a print within view, and loses it after crouching', () => {
  const { w, r, p, deploy, face, control, advance } = search()
  deploy()
  for (let j = 0; j < 3; ++j) {
    control(0, '', 1, true)
    advance(280)
  }
  const print = r.tracks?.[0]
  expect(print).toBeDefined()
  expect(dist(print!, p)).toBeLessThan(4)
  expect(r.clues?.[0]).toBeUndefined()
  control(0, 'crouch')
  advance(700)
  Object.assign(p, { x: 4.5, z: 6 })
  face(0, { x: print!.x, z: print!.z - 3 }, print!)
  expect(officerSees(w, r.officers[0], print!)).toBe(true)
  advance(140)
  expect(r.clues?.[0]?.kind).toBe('print')
  expect(r.exposure[0]).toBe(0)
  expect(r.officers[0].task).toBe('track')
  advance(4700)
  expect(r.tracks?.[0]).toBeUndefined()
  expect(r.clues?.[0]).toBeUndefined()
})

it('batches the visible footprint pairs and clears them on expiry', async () => {
  const { Group, PerspectiveCamera, InstancedMesh } = await import('three')
  const { RaidView } = await import('../src/raid')
  const { w, r, p, g, deploy } = search()
  deploy()
  r.tracks = {
    0: { x: p.x, z: p.z - 1, yaw: 0, until: g.now + 700 },
    1: { x: p.x + 2, z: p.z, yaw: 1, until: g.now + 200 },
  }
  const parent = new Group()
  const view = new RaidView(parent)
  const camera = new PerspectiveCamera()
  camera.position.set(p.x, 1.7, p.z)
  const shown = (ms: number) => {
    view.update(w, g.now + ms, camera, true, false)
    const soles = parent.getObjectByName('SWAT trail')
    expect(soles).toBeInstanceOf(InstancedMesh)
    return (soles as InstanceType<typeof InstancedMesh>).count
  }
  expect(shown(0)).toBe(4)
  expect(shown(300)).toBe(2)
  expect(shown(800)).toBe(0)
})

it('keeps sweeping after arriving at a quiet scene and does not stack the whole unit', () => {
  const { r, p, advance, g } = search()
  p.hiddenUntil = g.now + 99999
  advance(r.searchAt - g.now + 4400)
  const old = r.officers.map((o) => ({ ...o }))
  advance(4200)
  expect(r.officers.filter((o, i) => dist(old[i], o) > 1.4).length).toBeGreaterThanOrEqual(3)
  expect(r.officers.some((o) => o.task === 'watch')).toBe(true)
  expect(r.officers.some((o) => o.task === 'sweep')).toBe(true)
  expect(r.exposure.every((n) => n === 0)).toBe(true)
})

it('does not infer a distant closet from a sighting before a player ducked out of view', () => {
  const { r, g, w, p, spot, advance, deploy, face, control } = search(0, true)
  deploy()
  Object.assign(p, { x: stopX(1) + 4, z: -19 })
  face(0, { x: stopX(1), z: -19 })
  advance(80)
  expect(r.spotted?.[0]).toBeGreaterThan(0)
  w.effects = [{ x: stopX(1), z: -19, id: 28, start: g.now, end: g.now + 5800, owner: 0 }]
  advance(2000)
  Object.assign(p, { x: spot.x + 1.4, z: spot.z })
  for (const o of r.officers) Object.assign(o, { x: stopX(1), z: -19, yaw: Math.PI / 2 })
  control(0, 'shelter')
  advance(160)
  expect(r.hiding?.[0]?.inside).toBe(true)
  expect(r.hiding?.[0]?.officer).toBeUndefined()
})

it('uses a real decoy to divert an officer before the closet opens', () => {
  const { g, w, p, spot, r, advance, deploy, face, control } = search(0, true)
  advance(400)
  control(0, 'shelter')
  deploy()
  face(0, { x: spot.x + 5, z: spot.z })
  p.phoneNoise = g.now + 300
  advance(80)
  expect(r.hiding?.[0]?.officer).toBeDefined()
  p.held = 13
  w.loot.push({ x: p.x, z: p.z, id: 13, who: 0 })
  control(0, 'item')
  advance(120)
  expect(p.held).toBe(-1)
  expect(r.hiding?.[0]?.officer).toBeUndefined()
  const responder = r.officers.find((o) => o.task === 'decoy')!
  const lure = w.effects!.find((e) => e.owner === 0 && e.id === 13)!
  const door = r.hiding![0].entry
  expect(responder).toBeDefined()
  expect(dist(lure, door)).toBeGreaterThan(3)
  expect(clearRoute(w, door, lure)).toBe(true)
  advance(3200)
  expect(dist(responder, lure)).toBeLessThan(0.85)
  expect(dist(responder, door)).toBeGreaterThan(2.5)
  expect(r.hiding?.[0]?.inside).toBe(true)
  expect(r.hiding?.[0]?.opened).toBeUndefined()
  expect(r.exposure[0]).toBe(0)
})

it('lets a nearby teammate distract SWAT to widen the cuff window, never auto-awarding a hit', () => {
  const { t, g, w, p, deploy, control, advance } = search()
  deploy()
  advance(40)
  t.raid.capture(0, 'Plaza')
  const initial = p.ring!.half
  const ally = w.people[1]
  Object.assign(ally, { x: 9, z: 1, hiddenUntil: 0 })
  control(1, 'distract')
  expect(p.ring!.helpers).toBe(0)
  Object.assign(ally, { x: 1.5, z: 1 })
  expect(action(w, 1, g.s)?.id).toBe('distract')
  control(1, 'distract')
  control(1, 'distract')
  expect(p.ring!.helpers).toBe(1)
  expect(p.ring!.half).toBeGreaterThan(initial)
  expect(p.ring!.hits).toBe(0)
  expect(ally.noisyUntil).toBeGreaterThan(g.now)
  for (let j = 0; j < 3; ++j) {
    const ring = p.ring!
    advance(ring.center - g.now)
    control(0, 'ring:' + ring.id + ':' + ring.turn)
    advance(40)
  }
  expect(g.s.players[0].caught).toBeFalsy()
  expect(p.visibility).toBeGreaterThan(0)
  expect(p.ring).toBeUndefined()
})

it('matches the doors and sides of rotated closets and dumpsters to their solid footprint', () => {
  const spots = landmarks().filter(
    (c) =>
      (c.kind === 'Closet' && c.facing === Math.PI) ||
      (c.kind === 'Dumpster' && Math.abs(c.facing ?? 0) === Math.PI / 2),
  )
  expect(new Set(spots.map((c) => c.kind)).size).toBe(2)
  for (const c of spots) {
    expect(insideBounds(c, doorway(c), 0.25)).toBe(false)
    expect(insideBounds(c, inFront(c, 0, 0.91))).toBe(true)
    expect(insideBounds(c, inFront(c, 0.76))).toBe(false)
  }
})

it('leaves a reaction window even when a phone rings beside the searching officer', () => {
  const { g, p, spot, r, advance, deploy, face, control } = search(0, true)
  advance(400)
  control(0, 'shelter')
  deploy()
  face(0, inFront(spot, 1.25, -0.43))
  p.phoneNoise = g.now + 300
  advance(480)
  const h = r.hiding![0]
  expect(h.officer).toBe(0)
  expect(h.opened).toBeUndefined()
  expect(r.exposure[0]).toBe(0)
  advance(440)
  expect(h.opened).toBeDefined()
  advance(780)
  expect(r.exposure[0]).toBeGreaterThan(0)
})

it('returns a reduced-motion player to the door reveal after they looked away', async () => {
  const { Vector3, PerspectiveCamera } = await import('three')
  const { hideCamera } = await import('../src/hideScene')
  const { p, w, spot, r, advance, deploy, control } = search(0, true)
  advance(400)
  control(0, 'shelter')
  deploy()
  const h = r.hiding![0]
  for (const aspect of [390 / 844, 844 / 390]) {
    const cam = new PerspectiveCamera(70, aspect, 0.04, 90)
    h.opened = h.start + 4800
    hideCamera(cam, w, h, p, h.opened + 800, h.yaw + Math.PI / 2, -0.13, true)
    cam.updateMatrixWorld()
    const focus = new Vector3(spot.x, 1, spot.z).project(cam)
    expect(Math.max(Math.abs(focus.x), Math.abs(focus.y))).toBeLessThan(0.78)
    expect(focus.z).toBeLessThan(1)
  }
})

it('keeps shoulder clearance when two officers pursue a pair down the same path', () => {
  const { w, r, p, deploy, face, advance } = search()
  deploy()
  Object.assign(w.people[1], { x: p.x + 0.1, z: p.z, hiddenUntil: 0 })
  face(0, { x: 0, z: -5 })
  face(1, { x: 0.04, z: -5 })
  advance(470)
  const pair = r.officers.slice(0, 2)
  expect(pair.map((o) => o.task)).toEqual(['pursue', 'pursue'])
  expect(dist(pair[0], pair[1])).toBeGreaterThan(0.64)
  for (const o of pair) {
    expect(o.z).toBeGreaterThan(-4.2)
    expect(canWalk(o, w.van, w)).toBe(true)
  }
})

it('clips the searching officer’s torch at the closet door and restores it on a clear sweep', async () => {
  const { Group, PerspectiveCamera, Vector3 } = await import('three')
  const { RaidView } = await import('../src/raid')
  const { g, w, r, spot, deploy, face, advance } = search(0, true)
  deploy()
  advance(40)
  face(0, inFront(spot, 2.8), spot)
  const o = r.officers[0]
  const parent = new Group(),
    camera = new PerspectiveCamera()
  camera.position.set(spot.x + 4.3, 1.6, spot.z + 1.2)
  const view = new RaidView(parent)
  const reach = (ms: number) => {
    view.update(w, g.now + ms, camera, false, false)
    const pool = parent.getObjectByName('SWAT torch pool')
    expect(pool?.visible).toBe(true)
    return dist(o, pool!.getWorldPosition(new Vector3()))
  }
  expect(reach(0)).toBeLessThan(2.3)
  o.yaw += Math.PI
  expect(reach(500)).toBeGreaterThan(4)
})

it('keeps shelter markers facing the player and removes them during custody', async () => {
  const { Group, PerspectiveCamera, Quaternion } = await import('three')
  const { RaidView } = await import('../src/raid')
  const { w, spot, g } = search(0, true)
  const parent = new Group(),
    camera = new PerspectiveCamera()
  camera.position.set(spot.x + 2.6, 1.6, spot.z)
  camera.rotation.y = 0.7
  const view = new RaidView(parent)
  view.update(w, g.now + 500, camera, true, false, 0)
  const closet = parent.children.find((o) => dist(spot, o.position) < 0.03)
  const marker = closet?.getObjectByName('Shelter marker')
  expect(marker?.visible).toBe(true)
  expect(Math.abs(marker!.getWorldQuaternion(new Quaternion()).dot(camera.quaternion))).toBeCloseTo(1, 3)
  view.update(w, g.now + 600, camera, true, true, 0)
  expect(marker!.visible).toBe(false)
})

it('leaves an open path for both escorts when the closet is directly behind a player', async () => {
  const { custodyView, insideCover } = await import('../shared/raid')
  const { w, spot } = search(0, true)
  const p = doorway(spot)
  for (const distance of [2.84, 3.92]) {
    const camera = custodyView(w, p, distance)
    expect(dist(p, camera.mark)).toBeLessThan(2)
    expect(clearRoute(w, p, camera.mark)).toBe(true)
    const c = Math.cos(camera.yaw),
      d = Math.sin(camera.yaw)
    const step = (x: number, z: number) => ({
      x: camera.mark.x + x * c - z * d,
      z: camera.mark.z + x * d + z * c,
    })
    expect(clearRoute(w, camera.mark, step(-1.8, 0))).toBe(true)
    for (const q of [step(-1.32, 1.12), step(0.54, 0.094)]) {
      expect(canWalk(q, w.van, w)).toBe(true)
      expect(insideCover(w, q)).toBe(false)
    }
  }
})

it('gives a helper a real effect even at the late-night timing floor', () => {
  const { w, t, p, control, advance, deploy } = search()
  deploy()
  advance(40)
  p.arrests = 10
  Object.assign(w.people[1], { x: p.x + 1.4, z: p.z, hiddenUntil: 0 })
  t.raid.capture(0, 'SWAT')
  const before = p.ring!.half
  control(1, 'distract')
  expect(p.ring!.helper).toBe(1)
  expect(p.ring!.half).toBeGreaterThan(before)
  expect(p.ring!.hits).toBe(0)
})
