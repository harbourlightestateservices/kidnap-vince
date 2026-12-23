import * as T from 'three'
import { expect, it } from 'vitest'
import { names } from '../shared/data'
import { doorway, landmarks } from '../shared/hiding'
import { local, toward } from '../shared/sim'
import { intercom, cellDoor } from '../shared/jail'
import { place, precinct } from '../shared/city'
import { stateFor } from '../server/festival'
import { actorFor, skinned } from './cast-fixture'
import { setup } from './city-helper'
import { PartyView, posture } from '../src/party'
import { prefs } from '../src/audio'
import { IncidentView } from '../src/incident'
import { Equipment } from '../src/equipment'
import { WheelHands } from '../src/first-person-hands'
import { vehicleOf } from '../shared/fleet'

async function scene(i = 5) {
  const actor = await actorFor(names[i])
  actor.fit([])
  const group = new T.Group()
  group.add(actor.root)
  const game = setup(3, 6)
  const { w } = game
  const p = w.people[i]
  Object.assign(p, { seat: -1, kart: -1, speed: 0, x: 0, z: 0, yaw: Math.PI, stamp: 0 })
  function pose(now: number) {
    actor.animate(now / 1000, p.seat >= 0 ? 'sit' : p.speed ? 'jog' : 'idle', 0, p.speed, p.lift)
    posture(actor, group, p, i, w, now)
    group.updateMatrixWorld(true)
  }
  const point = (joint: string) => group.worldToLocal(actor.j[joint].getWorldPosition(new T.Vector3()))
  return { ...game, actor, group, p, pose, point }
}

it.each(['Dumpster', 'Closet'])('only the person searching a %s bends and reaches into it', async (kind) => {
  const { game, w, use, pose, p, point, group, actor } = await scene(0)
  game.now += 2000
  use('search')
  expect(p.gesture).toBeUndefined()
  const spot = landmarks().find((a) => a.kind === kind)!
  Object.assign(p, doorway(spot))
  group.position.set(p.x, 0, p.z)
  group.rotation.y = Math.PI - toward(p, spot)
  pose(game.now)
  const before = point('handR')
  use('search')
  expect(w.people[1].gesture).toBeUndefined()
  expect(p.gesture).toMatchObject({ kind, x: spot.x, z: spot.z, at: game.now })
  for (let j = 1; j <= 29; j++) pose(game.now + j * 16)
  expect(point('handR').z).toBeGreaterThan(before.z + 0.31)
  expect(actor.j.spine01.rotation.x).toBeGreaterThan(kind === 'Dumpster' ? 0.18 : 0.045)
  expect(group.position.x).toBe(p.x)
  for (let j = 30; j <= 96; j++) pose(game.now + j * 16)
  expect(point('handR').z).toBeLessThan(before.z + 0.09)
})

it('a shove knocks the chest back, the knees buckle, then both feet settle', async () => {
  const { pose, actor, p, point } = await scene()
  pose(2000)
  const rest = point('head')
  p.stumble = 2480
  for (let t = 2016; t <= 2176; t += 16) pose(t)
  expect(point('head').z).toBeLessThan(rest.z - 0.115)
  expect(actor.model.position.y).toBeLessThan(-0.095)
  for (let t = 2192; t <= 2900; t += 16) pose(t)
  expect(point('head').distanceTo(rest)).toBeLessThan(0.07)
  expect(Math.abs(point('footL').y - point('footR').y)).toBeLessThan(0.012)
})

it('slips sideways with intoxication and recovers balance after sobering up', async () => {
  const { p, pose, point } = await scene(2)
  pose(1000)
  const neutral = point('head')
  p.buzz = { units: 10, spores: 0 }
  p.sway = 0.58
  for (let t = 1016; t <= 1500; t += 16) pose(t)
  expect(Math.abs(point('head').x - neutral.x)).toBeGreaterThan(0.073)
  expect(Math.abs(point('handR').x)).toBeGreaterThan(0.36)
  delete p.buzz
  p.sway = 0
  for (let t = 1512; t <= 2300; t += 16) pose(t)
  expect(point('head').distanceTo(neutral)).toBeLessThan(0.08)
})

it('raises the guard and snaps the punching wrist forward before recovering', async () => {
  const { pose, p, point } = await scene()
  pose(1000)
  const rest = point('handL')
  p.punchAt = 1000
  for (let t = 1016; t <= 1176; t += 16) pose(t)
  expect(point('handL').y).toBeGreaterThan(rest.y + 0.23)
  expect(point('handR').z).toBeGreaterThan(0.5)
  expect(point('handR').y).toBeGreaterThan(1.25)
  for (let t = 1192; t <= 1650; t += 16) pose(t)
  expect(point('handL').distanceTo(rest)).toBeLessThan(0.09)
})

it('follows the correct door, steps up and settles into the seat without teleporting the rig', async () => {
  const { w, game, p, pose, point, group, t } = await scene(0)
  w.step = 'meet'
  w.ride = 0
  game.now += 2100
  Object.assign(w.van, { x: 0, z: 0, yaw: 0 })
  Object.assign(p, local(w.van, -1.91, -1.01), { yaw: Math.PI / 2 })
  group.rotation.y = Math.PI / 2
  group.position.set(p.x, 0.025, p.z)
  pose(game.now)
  const before = group.localToWorld(point('pelvis'))
  game.input('Brandon', {
    type: 'control', epoch: game.s.epoch,
    value: { seq: 1, go: 0, steer: 0, yaw: p.yaw, pitch: -0.18, use: 'open0' },
  })
  expect(p.gesture?.kind).toBe('door')
  for (let j = 1; j <= 15; j++) pose(game.now + j * 16)
  expect(point('handR').z).toBeGreaterThan(0.31)
  game.now += 320
  t.sit(0, 0)
  group.position.set(p.x, 0.46, p.z)
  group.rotation.y = Math.PI
  pose(game.now + 16)
  expect(group.localToWorld(point('pelvis')).distanceTo(before)).toBeLessThan(0.12)
  for (let j = 2; j <= 17; j++) pose(game.now + j * 16)
  expect(Math.abs(point('footL').y - point('footR').y)).toBeGreaterThan(0.13)
  for (let j = 18; j <= 49; j++) pose(game.now + j * 16)
  expect(Math.abs(point('pelvis').x)).toBeLessThan(0.04)
  expect(point('pelvis').y).toBeLessThan(0.7)
  expect(group.position.x).toBe(p.x)
})

it('projects the jail intercom and key use to the rescuer in the lockup only', () => {
  const { s, t, w, use, game } = setup(3, 6)
  const precinctDoor = place(precinct)
  t.outing.lose(4, 'Road pursuit')
  Object.assign(w.people[4], { seat: -1, arrestedAt: t.now - 9000 })
  t.leave(1)
  Object.assign(w.people[1], { x: precinctDoor.x, z: precinctDoor.road - 8.4, seat: -1, stamp: 0 })
  use('jailEnter', 1)
  const room = stateFor(s, names[1], t).world!
  const p = room.people[1]
  Object.assign(p, intercom)
  use('jailRadio', 1)
  expect(p.gesture).toMatchObject({ kind: 'radio', at: game.now })
  expect(w.people[1].gesture?.kind).not.toBe('radio')
  Object.assign(p, room.jail!.key)
  use('jailKey', 1)
  expect(p.gesture?.kind).toBe('key')
  Object.assign(p, cellDoor)
  use('jailOpen', 1)
  expect(p.gesture?.kind).toBe('unlock')
  for (let ms = 0; ms < 1440; ms += 40) game.advance(game.now + 40)
  expect(p.gesture).toBeUndefined()
})

function cameraView() {
  const { w } = setup(3, 6)
  w.loot = []
  const p = w.people[0]
  Object.assign(p, { seat: -1, kart: -1, x: 0, z: 0, speed: 0, held: -1 })
  const camera = new T.PerspectiveCamera(71, 16 / 9, 0.027, 171)
  const scene = new T.Scene()
  scene.add(camera)
  const view = new PartyView(scene, camera)
  const people = names.map(() => new T.Group())
  const draw = (now: number, blocked = false) => {
    view.update(w, 0, people, now, blocked, true)
    scene.updateMatrixWorld(true)
  }
  return { w, p, camera, view, people, draw }
}

it('keeps a first-person can in the palm through the sip and clears both after use', () => {
  const { w, p, camera, view, draw } = cameraView()
  p.held = 30
  w.loot = [{ who: 0, id: 30, x: 0, z: 0 }]
  draw(900)
  const wrist = view.fists[1]
  const can = view.pool[0]
  expect(wrist.visible && can.visible).toBe(true)
  const y = wrist.position.y
  w.loot[0].who = -3
  p.held = -1
  w.effects = [{ id: 30, owner: 0, start: 1000, end: 2800, x: 0, z: -1 }]
  for (let t = 1000; t <= 1600; t += 20) {
    camera.rotation.set(-0.21, 0.004 * t, 0.058)
    camera.position.set(1, 1.71, 0.001 * t)
    draw(t)
    expect(can.visible && wrist.visible).toBe(true)
    expect(wrist.getWorldPosition(new T.Vector3()).distanceTo(can.position)).toBeLessThan(0.125)
  }
  expect(wrist.position.y - y).toBeGreaterThan(0.07)
  expect(can.quaternion.angleTo(camera.quaternion)).toBeGreaterThan(0.69)
  draw(2160)
  expect(can.visible || wrist.visible).toBe(false)
})

it('reaches with different hands for a door, a search and a two-handed grapple without sticking', () => {
  const { w, p, view, draw } = cameraView()
  p.gesture = { kind: 'door', x: 0, z: -1, at: 1000 }
  draw(1195)
  const [left, right] = view.fists
  expect(right.visible).toBe(true)
  const door = right.position.clone()
  p.gesture = { kind: 'Dumpster', x: 0, z: -1, at: 2000 }
  draw(2480)
  expect(left.visible && right.visible).toBe(true)
  expect(right.position.distanceTo(door)).toBeGreaterThan(0.045)
  draw(3330)
  expect(left.visible || right.visible).toBe(false)
  w.step = 'meet'
  w.chase = { start: 0, holder: 0, deadline: 10000, grip: 0.47, immune: 0, lastTry: 3400, lastTap: 3400 }
  draw(3520)
  expect(left.visible && right.visible).toBe(true)
  const grasp = left.position.clone()
  draw(3730)
  expect(left.position.distanceTo(grasp)).toBeGreaterThan(0.026)
  draw(3800, true)
  expect(left.visible || right.visible).toBe(false)
})

it('the same drink reaches each character’s mouth, even when seated or turning', async () => {
  for (let i = 0; i < 6; i++) {
    const { actor, group, pose, p, w } = await scene(i)
    const camera = new T.PerspectiveCamera()
    const world = new T.Scene()
    const view = new PartyView(world, camera)
    const people = names.map(() => new T.Group())
    people[i] = group
    world.add(group)
    group.position.set(8, 0.08, -81)
    group.rotation.y = 0.83 * i
    p.seat = i % 2 ? i : -1
    w.loot = []
    w.effects = [{ id: 32, owner: i, start: 1000, end: 2800, x: 7.1, z: -81 }]
    for (let t = 1000; t <= 1592; t += 16) pose(t)
    view.update(w, (i + 1) % 6, people, 1592, false, true)
    const can = view.pool.find((item) => item.visible)
    expect(can, names[i]).toBeDefined()
    expect(can!.scale.x * 0.318).toBeLessThan(0.181)
    const rim = actor.j.head.worldToLocal(can!.localToWorld(new T.Vector3(0, 0.164, 0.023)))
    expect(rim.distanceTo(new T.Vector3(0, -0.033, 0.106)), names[i]).toBeLessThan(0.024)
    expect(can!.position.distanceTo(actor.j.handL.getWorldPosition(new T.Vector3()))).toBeLessThan(0.153)
    view.update(w, (i + 1) % 6, people, 2350, false, true)
    expect(can!.visible).toBe(false)
  }
})

it('the first-person running stride follows speed and stops when motion is reduced', () => {
  const { p, view, draw } = cameraView()
  p.speed = 5.45
  draw(1100)
  const arms = view.fists
  expect(arms.some((a) => a.visible)).toBe(true)
  const start = arms[0].position.clone()
  draw(1310)
  expect(arms[0].position.distanceTo(start)).toBeGreaterThan(0.041)
  const old = prefs.motion
  try {
    prefs.motion = true
    draw(1510)
    expect(arms.some((a) => a.visible)).toBe(false)
  } finally {
    prefs.motion = old
  }
})

it('kneels at the actual pedestrian and keeps both palms stacked through compressions', async () => {
  const { pose, group, actor, p, w, point } = await scene(0)
  const world = new T.Scene(), camera = new T.PerspectiveCamera()
  const responder = new IncidentView(world, camera)
  w.crossings = []
  w.incident = { phase: 'revive', lead: 0, helpers: [], style: 1, start: 0, ready: 0, until: 10000,
    x: 0, z: 1.81, origin: { x: 0, z: 1.81 } }
  world.add(group)
  const witness = names.map(() => new T.Group())
  witness[0] = group
  let high = -Infinity, low = Infinity
  for (let t = 1200; t <= 2200; t += 20) {
    pose(t)
    responder.update(w, 1, t, false, witness, [actor])
    group.updateMatrixWorld(true)
    const a = point('handL'), b = point('handR')
    expect(a.distanceTo(b)).toBeLessThan(0.18)
    expect(Math.abs(a.z - 1.81)).toBeLessThan(0.165)
    expect(a.x).toBeGreaterThan(0.19)
    expect(a.y).toBeGreaterThan(0.288)
    expect(a.y).toBeLessThan(0.512)
    high = Math.max(a.y, high)
    low = Math.min(a.y, low)
  }
  expect(high - low).toBeGreaterThan(0.026)
  expect(p.x).toBe(0)
  expect(p.z).toBe(0)
  w.incident.phase = 'recover'
  for (let t = 2220; t <= 3000; t += 20) pose(t)
  expect(point('pelvis').y).toBeGreaterThan(0.87)
  expect(point('pelvis').z).toBeLessThan(0.09)
})

it('carries the passenger under the shoulders and knees then follows the lift into the bin', async () => {
  const { w, pose, point } = await scene(3)
  w.incident = { phase: 'body', lead: 3, helpers: [], carrying: true, style: 1, start: 0, ready: 0,
    until: 4000, x: 0, z: 0.51, origin: { x: 0, z: 0.51 } }
  pose(1600)
  for (const joint of ['handR', 'handL']) {
    const palm = point(joint)
    expect(Math.abs(palm.x)).toBeGreaterThan(0.153)
    expect(palm.z).toBeGreaterThan(0.29)
    expect(palm.y).toBeGreaterThan(0.78)
    expect(palm.y).toBeLessThan(1.04)
  }
  const level = point('handR').y
  w.incident.phase = 'dispose'
  w.incident.bin = { kind: 'Dumpster', x: 0, z: 1.8 }
  pose(3270)
  expect(point('handR').y).toBeGreaterThan(level + 0.292)
})

it('the crew tugs toward Vince while he braces and twists away, and releases cleanly', async () => {
  const { w, pose, point, actor } = await scene(0)
  w.step = 'meet'
  Object.assign(w.people[5], { x: 0, z: 1.04 })
  w.chase = { holder: 0, start: 0, deadline: 6000, grip: 0.4, immune: 0, lastTap: 1200, lastTry: 1200 }
  pose(1500)
  expect(point('handL').z).toBeGreaterThan(0.644)
  expect(point('handR').z).toBeGreaterThan(0.644)
  expect(actor.model.position.y).toBeLessThan(-0.045)
  const contact = point('handR')
  pose(1670)
  expect(point('handR').distanceTo(contact)).toBeGreaterThan(0.033)
  w.chase.holder = -1
  for (let t = 1690; t <= 2300; t += 20) pose(t)
  expect(point('handL').z).toBeLessThan(0.154)
})

it('reacts to the actual vehicle impact, returning to an ordinary seated pose', async () => {
  const { p, w, pose, point } = await scene(1)
  p.seat = 1
  pose(1000)
  const neutral = point('head')
  Object.assign(vehicleOf(w, p.seat), { bumpAt: 1000, impactX: 0.87, impactZ: 0.75 })
  pose(1094)
  expect(point('head').x - neutral.x).toBeGreaterThan(0.079)
  expect(point('head').z - neutral.z).toBeGreaterThan(0.081)
  pose(1720)
  expect(point('head').distanceTo(neutral)).toBeLessThan(0.042)
})

it.each([0, 1, 2, 3, 4, 5])('swimmer %i keeps their face clear, rolls the shoulders, kicks and stands on exit', async (i) => {
  const { p, pose, point } = await scene(i)
  p.swimming = true
  pose(1200)
  expect(point('handL').x).toBeGreaterThan(0.415)
  expect(point('head').y).toBeGreaterThan(1.345)
  p.speed = 2.3
  let left = -Infinity, right = -Infinity, feet = 0
  for (let t = 1220; t <= 3050; t += 35) {
    pose(t)
    expect(point('head').y).toBeGreaterThan(1.345)
    if (t <= 1550) continue
    expect(point('head').z - point('pelvis').z).toBeGreaterThan(0.465)
    expect(point('footR').y).toBeLessThan(1.397)
    left = Math.max(left, point('handL').z - point('handR').z)
    right = Math.max(right, point('handR').z - point('handL').z)
    feet = Math.max(feet, Math.abs(point('footL').y - point('footR').y))
  }
  expect(Math.min(left, right)).toBeGreaterThan(0.564)
  expect(feet).toBeGreaterThan(0.171)
  p.swimming = false
  p.speed = 0
  for (let t = 3060; t < 3720; t += 30) pose(t)
  expect(point('footL').y).toBeLessThan(0.15)
  expect(Math.abs(point('head').z - point('pelvis').z)).toBeLessThan(0.122)
})

it('plants the hands and tucks one foot high over a low obstacle', async () => {
  const { p, point, pose } = await scene(1)
  p.speed = 4.1
  p.vaultAt = 1000
  p.lift = 1.14
  pose(1290)
  expect(point('handL').y).toBeLessThan(1.08)
  expect(point('handR').y).toBeLessThan(1.08)
  expect(point('footL').y).toBeGreaterThan(0.475)
  expect(point('footL').z).toBeGreaterThan(0.186)
  expect(point('footR').z).toBeLessThan(-0.168)
  p.lift = 0
  pose(1750)
  expect(point('head').y).toBeGreaterThan(1.435)
})

it('frees both hands for a swim or a vault and puts the carried item back after', () => {
  const { p, w, view, draw } = cameraView()
  p.held = 30
  p.speed = 2.3
  w.loot = [{ who: 0, id: 30, x: 0, z: 0 }]
  draw(1000)
  expect(view.pool[0].visible).toBe(true)
  p.swimming = true
  draw(1335)
  expect(view.pool[0].visible).toBe(false)
  expect(view.fists.every(a => a.visible)).toBe(true)
  const pos = view.fists[1].position.clone()
  draw(1745)
  expect(view.fists[1].position.distanceTo(pos)).toBeGreaterThan(0.093)
  p.swimming = false
  p.vaultAt = 2000
  p.lift = 1.14
  draw(2310)
  expect(view.pool[0].visible).toBe(false)
  expect(view.fists.every(a => a.visible)).toBe(true)
  p.lift = 0
  draw(2660)
  expect(view.pool[0].visible).toBe(true)
})

it('keeps a carried person on the moving wrists above paved or elevated ground', async () => {
  const { actor, group, w, pose, p } = await scene(1)
  const scene3 = new T.Scene(), camera = new T.PerspectiveCamera()
  const view = new IncidentView(scene3, camera)
  scene3.add(group)
  const witnesses = names.map(() => new T.Group())
  witnesses[1] = group
  w.crossings = []
  w.incident = { phase: 'body', lead: 1, helpers: [], carrying: true, style: 1, start: 0, ready: 0,
    until: 4000, x: 0, z: 0.51, origin: { x: 0, z: 0.51 } }
  p.speed = 2.1
  group.position.set(0, 0.65, 0)
  for (let t = 1200; t < 2200; t += 40) {
    p.x = group.position.x = 0.002 * (t - 1200)
    pose(t)
    view.update(w, 0, t, false, witnesses, [actor, actor])
    const hips = scene3.getObjectByName('Pedestrian')!.children[0].getWorldPosition(new T.Vector3())
    const left = actor.j.handL.getWorldPosition(new T.Vector3())
    const right = actor.j.handR.getWorldPosition(new T.Vector3())
    const centre = left.lerp(right, 0.5)
    expect(hips.y - centre.y).toBeGreaterThan(0.049)
    expect(hips.distanceTo(centre)).toBeLessThan(0.212)
  }
})

it.each([0, 1, 2, 3, 4, 5])('closes both fists on a punch and articulates the lips on rig %i without rewriting the mesh', async (i) => {
  const { actor, p, pose } = await scene(i)
  const [mesh] = skinned(actor)
  const shader = {
    uniforms: {} as Record<string, { value: T.Vector4 }>,
    vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <color_fragment>',
  }
  ;(mesh.material as T.MeshStandardMaterial).onBeforeCompile(shader as never, null as never)
  const state = shader.uniforms.acting
  expect(state).toBeDefined()
  expect(shader.vertexShader).toContain('acting')
  const mask = mesh.geometry.getAttribute('articulation') as T.BufferAttribute
  let left = 0, right = 0, smile = 0, jaw = 0
  for (let v = 0; v < mask.count; v++) {
    if (mask.getY(v) < -3) {
      if (mask.getX(v) < 0) left++
      else right++
    } else {
      if (mask.getX(v) > 10 && mask.getY(v) >= 0) smile++
      if (mask.getY(v) > 10) jaw++
    }
  }
  expect(Math.min(left, right)).toBeGreaterThan(50)
  expect(Math.min(smile, jaw)).toBeGreaterThan(125)
  p.punchAt = 1200
  pose(1360)
  expect(Math.min(state.value.z, state.value.w)).toBeGreaterThan(0.889)
  pose(1750)
  expect(Math.max(state.value.z, state.value.w)).toBeLessThan(0.175)
  actor.animate(3.42, 'cheer')
  expect(state.value.x).toBeGreaterThan(0.004)
  expect(state.value.y).toBeGreaterThan(0.002)
  actor.animate(6.52, 'blush')
  expect(state.value.x).toBeLessThan(-0.003)
  actor.animate(6.8, 'portrait')
  expect(state.value.toArray()).toEqual([0, 0, 0, 0])
  expect(mask.version).toBe(0)
})

it('gives a captive a guarded pose, a visible pipe knock, and free hands once the doors open', async () => {
  const { t, s, w, use, actor, group, point } = await scene(4)
  const entrance = place(precinct)
  t.outing.lose(4, 'Road pursuit')
  Object.assign(w.people[4], { seat: -1, arrestedAt: t.now - 9000 })
  t.leave(1)
  Object.assign(w.people[1], { x: entrance.x, z: entrance.road - 8.4, seat: -1, stamp: 0 })
  use('jailEnter', 1)
  const room = stateFor(s, names[1], t).world!
  const p = room.people[4]
  const pose = (now: number) => {
    group.position.set(p.x, 0, p.z)
    group.rotation.y = Math.PI - p.yaw
    actor.animate(now / 1000, 'idle')
    posture(actor, group, p, 4, room, now)
    group.updateMatrixWorld(true)
  }
  p.arrestedAt = t.now - 6000
  pose(t.now)
  const rest = point('handR')
  expect(rest.z).toBeGreaterThan(0.148)
  expect(rest.y).toBeGreaterThan(1.025)
  p.gesture = { kind: 'knock', at: t.now, ...cellDoor }
  pose(t.now + 190)
  expect(point('handR').distanceTo(rest)).toBeGreaterThan(0.164)
  expect(actor.expression!.w).toBeGreaterThan(0.83)
  room.jail!.opened = true
  pose(t.now + 1100)
  expect(point('handR').z).toBeLessThan(0.15)
})

it('the remote key follows the correct hand and disappears on hand-off', async () => {
  const { t, s, w, use, actor, group } = await scene(1)
  const entrance = place(precinct)
  t.outing.lose(4, 'Road pursuit')
  Object.assign(w.people[4], { seat: -1, arrestedAt: t.now - 9000 })
  t.leave(1)
  Object.assign(w.people[1], { x: entrance.x, z: entrance.road - 8.4, seat: -1, stamp: 0 })
  use('jailEnter', 1)
  const room = stateFor(s, names[1], t).world!
  const p = room.people[1]
  const pose = (now: number) => {
    group.position.set(p.x, 0, p.z)
    group.rotation.y = Math.PI - p.yaw
    actor.animate(now / 1000, 'idle')
    posture(actor, group, p, 1, room, now)
    group.updateMatrixWorld(true)
  }
  room.jail!.carrier = 1
  pose(t.now)
  const key = actor.j.handR.getObjectByName('Cell key')
  expect(key?.visible).toBe(true)
  expect(key!.position.length()).toBeLessThan(0.134)
  room.jail!.carrier = 3
  pose(t.now + 80)
  expect(key?.visible).toBe(false)
})

it('distinguishes ascent, falling and landing on the camera even after the jump timestamp is removed', () => {
  const { p, view, draw } = cameraView()
  draw(1000)
  p.jumpAt = 1010
  p.lift = 0.43
  draw(1160)
  const start = view.fists[1].position.clone()
  p.lift = 0.58
  draw(1320)
  p.lift = 0.43
  draw(1480)
  expect(start.distanceTo(view.fists[1].position)).toBeGreaterThan(0.071)
  delete p.jumpAt
  p.lift = 0
  draw(1670)
  draw(1740)
  expect(view.fists.every(a => a.visible)).toBe(true)
  draw(2180)
  expect(view.fists.some(a => a.visible)).toBe(false)
})

it('shows the money in the same right hand as the pickpocket reach, only for successful attempts', () => {
  const { p, view, draw } = cameraView()
  p.gesture = { kind: 'pick', at: 900, x: 0, z: -1.1 }
  draw(1080)
  const right = view.fists[1]
  expect(right.visible).toBe(true)
  expect(right.getObjectByName('Bills')).toBeUndefined()
  p.swipeAt = 900
  draw(1460)
  expect(right.visible).toBe(true)
  expect(right.getObjectByName('Bills')?.visible).toBe(true)
  draw(2220)
  expect(right.getObjectByName('Bills')?.visible).toBe(false)
})

it('gives a more recent use priority over the last search and never replays it', () => {
  const { p, w, view, draw } = cameraView()
  p.gesture = { kind: 'Dumpster', at: 900, x: 0, z: 1.6 }
  w.effects = [{ owner: 0, id: 35, start: 1040, end: 2140, x: 0, z: 1 }]
  draw(1420)
  expect(view.pool.some(g => g.visible)).toBe(true)
  draw(2080)
  expect(view.fists.some(a => a.visible)).toBe(false)
})

it.each([16 / 9, 390 / 844, 4 / 3])('raises the local handset at the visible left edge for aspect %f', (aspect) => {
  const { camera, p, view, draw } = cameraView()
  camera.aspect = aspect
  camera.updateProjectionMatrix()
  p.phone = { state: 'talking', cycle: 1, due: 0, message: 0 }
  draw(1010)
  const item = view.fists[0].getObjectByName('Handset')!
  expect(item.visible).toBe(true)
  const position = item.getWorldPosition(new T.Vector3()).project(camera)
  expect(position.x).toBeGreaterThan(-0.958)
  expect(position.x).toBeLessThan(-0.531)
  expect(Math.abs(position.y)).toBeLessThan(0.74)
  p.phone.state = 'quiet'
  draw(1590)
  expect(item.visible).toBe(false)
})

it('keeps the phone screen facing each caller’s ear as the head turns and the jaw moves', async () => {
  for (let i = 0; i < 6; i++) {
    const { actor, p, pose, group } = await scene(i)
    p.phone = { state: 'talking', cycle: 1, due: 0, message: 0 }
    const orientation = new T.Quaternion(), head = actor.j.head
    let min = 1, max = 0
    for (let t = 1120; t < 1840; t += 60) {
      group.rotation.y = t * 0.002
      pose(t)
      const phone = actor.j.handL.children.find(c => c.visible)!
      const position = head.worldToLocal(phone.getWorldPosition(new T.Vector3()))
      const screen = new T.Vector3(0, 0, 1).applyQuaternion(phone.getWorldQuaternion(orientation))
        .applyQuaternion(head.getWorldQuaternion(orientation).invert())
      expect(screen.x).toBeLessThan(-0.91)
      // The long edge lies along the fingers. The broad palm supports
      // the back of the phone, with the screen pressed against the ear.
      const grip = new T.Vector3(0, 0, 1).applyQuaternion(phone.quaternion)
      expect(grip.x, names[i]).toBeLessThan(-0.95)
      const wrist = head.worldToLocal(actor.j.handL.getWorldPosition(new T.Vector3()))
      expect(wrist.x, names[i]).toBeGreaterThan(position.x + 0.031)
      expect(Math.abs(wrist.z - position.z)).toBeLessThan(0.023)
      expect(Math.abs(position.x - 0.115)).toBeLessThan(0.019)
      expect(Math.abs(position.y)).toBeLessThan(0.043)
      expect(position.z).toBeGreaterThan(0.006)
      min = Math.min(min, actor.expression!.y)
      max = Math.max(max, actor.expression!.y)
    }
    expect(max - min).toBeGreaterThan(0.003)
  }
})

it.each([0, 1, 2, 3, 4, 5])('rig %i has a quiet idle gesture between shifts of weight, with the shoes planted', async (i) => {
  const { point, pose, actor } = await scene(i)
  pose(1000)
  const left = point('handL'), right = point('handR')
  const feet = [point('footL'), point('footR')]
  let gesture = 0, shift = 0, slide = 0
  for (let t = 1050; t < 15600; t += 50) {
    pose(t)
    gesture = Math.max(gesture, point('handL').distanceTo(left), point('handR').distanceTo(right))
    shift = Math.max(shift, Math.abs(actor.model.position.x))
    slide = Math.max(slide, feet[0].distanceTo(point('footL')), feet[1].distanceTo(point('footR')))
  }
  expect(gesture).toBeGreaterThan(0.249)
  expect(shift).toBeGreaterThan(0.022)
  expect(slide).toBeLessThan(0.013)
})

it('moves through walk, jog and sprint, leaning into top speed and absorbing the drop on both feet', async () => {
  const { actor, p, pose, point } = await scene(0)
  let t = 500
  const stride = (speed: number) => {
    let lean = 0, bend = 0, spread = 0
    p.speed = speed
    for (let frame = 0; frame < 115; frame++) {
      pose(t += 16)
      if (frame < 35) continue
      lean += (actor.j.spine01.rotation.x + actor.j.chest.rotation.x) / 80
      bend -= actor.j.forearmL.rotation.x / 80
      spread = Math.max(spread, Math.abs(point('handL').z - point('handR').z))
    }
    return { lean, bend, spread }
  }
  const walk = stride(1.7), jog = stride(3.62), sprint = stride(5.46)
  expect(jog.lean - walk.lean).toBeGreaterThan(0.053)
  expect(sprint.lean - jog.lean).toBeGreaterThan(0.11)
  expect(sprint.bend - jog.bend).toBeGreaterThan(0.257)
  expect(sprint.spread - walk.spread).toBeGreaterThan(0.049)
  p.speed = 0
  for (let k = 1; k < 41; k++) {
    p.lift = 2.36 * (k / 41) * (1 - k / 41)
    pose(t += 16)
  }
  p.lift = 0
  let compress = 0
  for (let k = 0; k < 28; k++) {
    pose(t += 16)
    compress = Math.min(compress, actor.model.position.y)
  }
  expect(compress).toBeLessThan(-0.069)
  expect(Math.abs(actor.model.position.y)).toBeLessThan(0.005)
})

it('briefly brings the hand into the bottom edge at walking pace', () => {
  const { view, draw, camera, p } = cameraView()
  p.speed = 1.75
  let closest = -Infinity
  for (let t = 300; t < 1700; t += 34) {
    draw(t)
    const palm = view.fists[0]
    const point = palm.getWorldPosition(new T.Vector3()).project(camera)
    if (palm.visible && Math.abs(point.x) < 1) closest = Math.max(closest, point.y)
  }
  expect(closest).toBeGreaterThan(-0.941)
  expect(closest).toBeLessThan(-0.612)
})

it('shares palm geometry across both hands and across local camera changes', () => {
  const first = cameraView(), second = cameraView()
  first.p.punchAt = second.p.punchAt = 1000
  first.draw(1170)
  second.draw(1170)
  const find = (g: T.Group) => {
    const meshes: T.Mesh[] = []
    g.traverseVisible(o => { if (o instanceof T.Mesh) meshes.push(o) })
    return meshes
  }
  const left = find(first.view.fists[0]), right = find(first.view.fists[1]), next = find(second.view.fists[0])
  expect(left.length).toBe(4)
  left.forEach((m, i) => {
    expect(m.geometry === right[i].geometry).toBe(true)
    expect(m.geometry === next[i].geometry).toBe(true)
    expect(m.material === next[i].material).toBe(false)
    expect(m.geometry.index).toBeTruthy()
  })
})

it('does not add running fists or an idle reach over an occupied takeaway hand', async () => {
  const { p, w, draw, view } = cameraView()
  w.step = 'return'
  p.carry = w.stop = 3
  p.speed = 5.4
  draw(1140)
  expect(view.fists.some(h => h.visible)).toBe(false)
  const { actor, p: q, w: road, pose, point } = await scene(2)
  road.step = 'return'
  q.carry = road.stop = 3
  let leastHeight = Infinity
  for (let t = 1000; t < 9600; t += 75) {
    pose(t)
    leastHeight = Math.min(leastHeight, point('handL').y)
  }
  expect(leastHeight).toBeGreaterThan(1.063)
  q.carry = -1
  for (let t = 9600; t < 10500; t += 35) pose(t)
  expect(point('handL').y).toBeLessThan(1.058)
  expect(actor.streetReach).toBe(false)
})

it('uses the same articulated grip on venue equipment and keeps trigger and handle inside the palm', () => {
  const world = new T.Scene(), camera = new T.PerspectiveCamera(71, 16 / 9)
  const equipment = new Equipment(world, camera, false)
  try {
    for (const [id, y, z] of [[1, -0.042, 0], [2, -0.098, 0.125], [4, -0.132, 0.051], [8, -0.09, 0]]) {
      const body = new T.Group()
      equipment.grip(body, id)
      body.updateMatrixWorld(true)
      const wrist = body.getObjectByName('Right palm')!
      expect(wrist, 'grip ' + id).toBeDefined()
      expect(wrist.getObjectByName('Player thumb')).toBeDefined()
      const handle = wrist.worldToLocal(new T.Vector3(0, y, z))
      expect(handle.length(), 'grip ' + id).toBeLessThan(0.089)
      expect(handle.y).toBeLessThan(-0.013)
      expect(handle.z, 'grip depth ' + id).toBeLessThan(0.009)
    }
  } finally {
    equipment.release()
  }
})

it('hides the takeaway on both views during a call and when switching to a vehicle', async () => {
  const { actor, group, s, w, p, pose } = await scene(0)
  const camera = new T.PerspectiveCamera(71, 16 / 9)
  const equipment = new Equipment(new T.Scene(), camera, false)
  p.x = -890
  w.step = 'return'
  p.carry = w.stop = 1
  function draw(t: number) {
    pose(t)
    equipment.update(w, 0, t, s)
    equipment.otherPlayers(w, [actor], [group], t)
  }
  try {
    draw(1040)
    const cup = group.children.find(c => c.userData.id === 1)!
    expect(cup.visible && equipment.hand.visible).toBe(true)
    p.phone = { state: 'talking', cycle: 1, due: 0, message: 0 }
    draw(1450)
    expect(cup.visible || equipment.hand.visible).toBe(false)
    const phone = actor.j.handL.getObjectByName('Crew handset')!
    expect(phone.visible).toBe(true)
    delete p.phone
    for (let time = 1466; time < 1960; time += 16) {
      draw(time)
      expect(cup.visible && phone.visible).toBe(false)
    }
    draw(1960)
    expect(cup.visible && equipment.hand.visible).toBe(true)
    p.seat = 0
    draw(2130)
    expect(cup.visible || equipment.hand.visible).toBe(false)
  } finally {
    equipment.release()
  }
})

it('tracks the moving shoulders in first person while holding Vince', async () => {
  const { actor, group, p, w, pose } = await scene(5)
  const camera = new T.PerspectiveCamera(71, 16 / 9, 0.027, 171)
  camera.position.y = 1.71
  const world = new T.Scene(), crew = names.map(() => new T.Group())
  group.position.set(0, 0, -0.99)
  Object.assign(p, { x: 0, z: -0.99 })
  Object.assign(w.people[0], { x: 0, z: 0, seat: -1, kart: -1, yaw: 0 })
  w.step = 'meet'
  w.chase = { holder: 0, start: 0, deadline: 6000, grip: 0.4, immune: 0, lastTap: 1200, lastTry: 1200 }
  w.loot = []
  crew[5] = group
  world.add(group, camera)
  const view = new PartyView(world, camera)
  for (let t = 1100; t <= 2100; t += 55) {
    p.x = group.position.x = 0.099 * Math.sin(t * 0.01)
    pose(t)
    view.update(w, 0, crew, t, false, true)
    for (const [i, shoulder] of [[0, 'upper_armR'], [1, 'upper_armL']] as const) {
      const target = actor.j[shoulder].getWorldPosition(new T.Vector3())
      const grip = view.fists[i].localToWorld(new T.Vector3(0, -0.051, -0.071))
      expect(target.distanceTo(grip)).toBeLessThan(0.18)
    }
  }
})

it('keeps all four fingertips out of the call screen and the screen inside a portrait view', () => {
  const { camera, p, view, draw } = cameraView()
  camera.aspect = 390 / 844
  camera.updateProjectionMatrix()
  p.phone = { state: 'talking', cycle: 1, due: 0, message: 0 }
  draw(1250)
  const hand = view.fists[0]
  const screen = hand.getObjectByName('Handset')!
  const points = (hand.getObjectByName('Player fingertips') as T.Mesh).geometry.getAttribute('position')
  const finger = hand.getObjectByName('Player fingertips')!
  let clipping = 0
  const point = new T.Vector3()
  for (let v = 0; v < points.count; v++) {
    screen.worldToLocal(finger.localToWorld(point.fromBufferAttribute(points, v)))
    if (Math.abs(point.x) < 0.038 && Math.abs(point.z) < 0.075 && point.y < -0.009) clipping++
  }
  expect(clipping).toBe(0)
  const corner = screen.localToWorld(new T.Vector3(0.038, 0, -0.075)).project(camera)
  expect(corner.x).toBeGreaterThan(-1.008)
})

it('does not add a third arm on top of the steering wheel after re-boarding', () => {
  const { view, p, draw } = cameraView()
  p.gesture = { kind: 'board', x: -1.2, z: 0, at: 1200 }
  p.seat = 0
  for (let t = 1220; t < 1900; t += 34) {
    draw(t)
    expect(view.fists.some(a => a.visible)).toBe(false)
  }
  p.seat = 1
  p.gesture.at = 1900
  draw(2080)
  expect(view.fists[1].visible).toBe(true)
  draw(2640)
  expect(view.fists.some(a => a.visible)).toBe(false)
})

it.each([0, 1, 2, 3, 4, 5])('rig %i greets with an upright open palm, a bent elbow and a clean release', async (i) => {
  const { actor, group, point } = await scene(i)
  const palm = actor.j.handR
  let left = Infinity, right = -Infinity, pop = 0
  let previous: T.Vector3 | undefined
  const orientation = new T.Quaternion()
  for (let n = 0; n < 185; n++) {
    actor.animate(1 + n / 60, n < 128 ? 'wave' : 'idle')
    group.updateMatrixWorld(true)
    const wrist = point('handR')
    if (previous) pop = Math.max(pop, wrist.distanceTo(previous))
    previous = wrist
    if (n < 128) {
      const fingers = new T.Vector3(0, -1, 0).applyQuaternion(palm.getWorldQuaternion(orientation))
      const front = new T.Vector3(1, 0, 0).applyQuaternion(orientation)
      expect(fingers.y).toBeGreaterThan(0.82)
      expect(front.z).toBeGreaterThan(0.84)
      expect(wrist.y - point('forearmR').y).toBeGreaterThan(0.123)
      expect(wrist.x).toBeLessThan(-0.276)
      left = Math.min(left, wrist.x)
      right = Math.max(right, wrist.x)
    }
  }
  expect(right - left).toBeGreaterThan(0.11)
  expect(pop).toBeLessThan(0.109)
  expect(point('handR').y).toBeLessThan(1.112)
})

it('keeps the driver on the real rim or bars while turning, and releases only the occupied hand', () => {
  const camera = new T.PerspectiveCamera(71, 16 / 9)
  const parent = new T.Group(), wheel = new T.Group(), world = new T.Scene()
  world.add(parent, camera)
  parent.position.set(5.9, 1.471, -11.38)
  parent.rotation.set(0.307, -1.108, 0.113)
  parent.add(wheel)
  camera.position.set(5.8, 1.812, -11.17)
  camera.rotation.set(-0.142, -0.943, 0.056)
  const grip = new WheelHands(camera)
  const other = [new T.Group(), new T.Group()]
  other.forEach(a => a.visible = false)
  for (const ride of [0, 1, 2, 4, 7, 9]) {
    for (const turn of [-0.91, 0, 0.91]) {
      const bars = ride === 2 || ride === 7
      wheel.rotation.set(0, bars ? turn * 0.376 : 0, bars ? 0 : turn)
      grip.update(wheel, ride, 1, '', other)
      world.updateMatrixWorld(true)
      for (const [hand, d] of [[grip.left, -1], [grip.right, 1]] as const) {
        expect(hand.palm.visible).toBe(true)
        const r = ride === 0 ? 0.19 : ride === 4 || ride === 9 ? 0.204 : 0.178
        const handle = bars ? new T.Vector3(d * 0.281, 0, 0.019)
          : new T.Vector3(d * r * Math.cos(0.233), r * Math.sin(0.233), 0)
        const inPalm = hand.palm.worldToLocal(wheel.localToWorld(handle))
        expect(inPalm.length()).toBeLessThan(0.073)
        expect(inPalm.y).toBeLessThan(-0.019)
        expect(inPalm.z).toBeLessThan(-0.014)
      }
      expect(wheel.children.length).toBe(0)
    }
  }
  other[1].visible = true
  grip.update(wheel, 0, 1, '', other)
  expect(grip.left.palm.visible).toBe(true)
  expect(grip.right.palm.visible).toBe(false)
  grip.update(undefined, 0, 1, '', other)
  expect(grip.root.visible).toBe(false)
})

it.each([16 / 9, 390 / 844])('keeps the venue grip in the lower frame at aspect %f', (aspect) => {
  const { s, w } = setup(3, 6), p = w.people[0]
  const camera = new T.PerspectiveCamera(71, aspect)
  const equipment = new Equipment(new T.Scene(), camera, false)
  try {
    Object.assign(p, { x: -890, seat: -1, kart: -1, speed: 0, tries: 0, until: 0 })
    const grips: Record<number, [number, number]> = {}
    for (const id of [2, 3, 4]) {
      const narrow = aspect < 0.84
      camera.fov = id === 4 ? (narrow ? 64 : 50) : narrow ? 88 : 71
      camera.updateProjectionMatrix()
      p.carry = w.stop = id
      p.inside = id !== 3
      w.step = p.inside ? 'activity' : 'return'
      w.goal = 1000
      equipment.update(w, 0, 1330, s)
      expect(equipment.hand.visible).toBe(true)
      const wrist = equipment.hand.getObjectByName('Right palm')!
      const center = wrist.localToWorld(new T.Vector3(0, -0.045, -0.043)).project(camera)
      grips[id] = [center.x, center.y]
    }
    for (const [id, [x, y]] of Object.entries(grips)) {
      expect.soft(x, 'grip ' + id).toBeLessThan(0.945)
      expect.soft(y, 'grip ' + id).toBeGreaterThan(-0.928)
      expect.soft(y, 'grip ' + id).toBeLessThan(-0.46)
    }
  } finally {
    equipment.release()
  }
})

it('stows a live handset immediately during swimming and vaults, and raises it again ashore', () => {
  const { p, draw, view } = cameraView()
  p.phone = { state: 'talking', cycle: 1, due: 0, message: 0 }
  draw(1100)
  const phone = view.fists[0].getObjectByName('Handset')!
  expect(phone.visible).toBe(true)
  p.swimming = true
  draw(1135)
  expect(view.fists.every(h => h.visible)).toBe(true)
  expect(phone.visible).toBe(false)
  p.swimming = false
  p.vaultAt = 1170
  draw(1370)
  expect(view.fists.every(h => h.visible)).toBe(true)
  expect(phone.visible).toBe(false)
  draw(2080)
  expect(phone.visible && view.fists[0].visible).toBe(true)
})

it.each([
  [0, -0.153, 0.182, -0.013],
  [31, 0, 0.201, 0],
  [33, -0.17, 0, 0],
  [34, -0.17, 0, 0],
  [35, 0.14, 0.141, 0],
])('lines up a bite on the edge of food %i across the cast and through turns', async (id, x, y, z) => {
  const world = new T.Scene()
  const view = new PartyView(world, new T.PerspectiveCamera())
  const people = names.map(() => new T.Group())
  for (let i = 0; i < names.length; i++) {
    const { actor, group, pose, p, w } = await scene(i)
    people[i] = group
    world.add(group)
    group.position.set(8, 0.08, -81)
    group.rotation.y = 0.76 * i
    p.seat = i % 2 ? i : -1
    w.loot = []
    w.effects = [{ id, owner: i, start: 1000, end: 2800, x: 7.1, z: -81 }]
    for (let t = 1000; t <= 1592; t += 32) pose(t)
    view.update(w, (i + 1) % 6, people, 1592, false, true)
    const food = view.pool.find(item => item.visible)!
    expect(food, names[i]).toBeDefined()
    const extent = id === 31 ? 0.36 : id === 35 ? 0.398 : id === 0 ? 0.434 : 0.34
    expect(food.scale.x * extent).toBeLessThan(id === 0 ? 0.248 : 0.192)
    const bite = actor.j.head.worldToLocal(food.localToWorld(new T.Vector3(x, y, z)))
    expect(bite.distanceTo(new T.Vector3(0, -0.033, 0.106)), names[i]).toBeLessThan(0.024)
    expect(food.position.distanceTo(actor.j.handL.getWorldPosition(new T.Vector3()))).toBeLessThan(0.153)
    expect(actor.j.head.worldToLocal(food.getWorldPosition(new T.Vector3())).z).toBeGreaterThan(0.156)
  }
})

it('uses one right hand to interrupt a witness call and returns the prop after the sweep', async () => {
  const { w, t, p, group, point, pose } = await scene(0)
  t.witnesses.begin()
  const caller = w.watch!.crowd[0]
  const start = Math.max(1, t.now)
  Object.assign(caller, { x: 0, z: 0.95, call: start, until: start + 2500, dropped: 0 })
  p.held = 30
  w.loot = [{ who: 0, id: p.held, x: 0, z: 0 }]
  const people = names.map(() => new T.Group())
  people[0] = group
  const view = new PartyView(new T.Scene(), new T.PerspectiveCamera())
  const draw = (age: number) => {
    pose(start + age)
    view.update(w, 0, people, start + age, false, true)
  }
  draw(0)
  expect(view.pool.some(g => g.visible)).toBe(true)
  t.witnesses.knock(0, 0)
  expect(caller.by).toBe(0)
  draw(166)
  const approach = view.fists[1].position.clone()
  const shoulder = point('handR')
  expect(view.fists.filter(h => h.visible)).toHaveLength(1)
  expect(view.pool.some(g => g.visible)).toBe(false)
  draw(360)
  expect(view.fists[1].position.x).toBeLessThan(approach.x - 0.22)
  expect(point('handR').x).toBeGreaterThan(shoulder.x + 0.164)
  draw(719)
  expect(view.pool.some(g => g.visible)).toBe(true)
  expect(view.fists.filter(h => h.visible)).toHaveLength(1)
})

it.each([0, 1, 2, 3, 4, 5, 6, 7])('shows both hands wrapping the near edge of pedestrian %i outside the jacket', (style) => {
  const { camera, w, draw, p, people, view } = cameraView()
  const world = new T.Scene(), incident = new IncidentView(world, camera)
  w.crossings = []
  w.incident = { phase: 'body', lead: 0, helpers: [], carrying: true, style, start: 0, ready: 0,
    until: 4000, x: 0, z: 0.51, origin: { x: 0, z: 0.51 } }
  p.speed = 2.1
  for (const t of [1220, 1400, 1580]) {
    draw(t)
    incident.update(w, 0, t, false, people, [])
    const pedestrian = world.getObjectByName('Pedestrian')!
    const hips = pedestrian.children[0].getWorldPosition(new T.Vector3())
    for (const hand of view.fists) {
      expect(hand.visible).toBe(true)
      const tip = hand.getObjectByName('Player fingertips')!.localToWorld(new T.Vector3(0, 0, -0.042))
      const sleeve = hand === view.fists[0]
      const depth = (tip.z - hips.z) / pedestrian.scale.x
      expect(depth).toBeGreaterThan(sleeve ? 0.322 : 0.239)
      expect(depth).toBeLessThan(sleeve ? 0.375 : 0.299)
      expect(tip.project(camera).y).toBeGreaterThan(-0.925)
    }
  }
})

it('keeps a pocket prop out of a caller’s left hand until the handset is away', async () => {
  const { actor, p, w, pose, group } = await scene(2)
  const view = new PartyView(new T.Scene(), new T.PerspectiveCamera())
  const people = names.map(() => new T.Group())
  people[2] = group
  p.held = 30
  w.loot = [{ who: 2, id: p.held, x: 0, z: 0 }]
  p.phone = { state: 'talking', cycle: 1, due: 0, message: 0 }
  function draw(t: number) {
    pose(t)
    view.update(w, 0, people, t, false, true)
  }
  draw(1130)
  const phone = actor.j.handL.getObjectByName('Crew handset')!
  expect(phone.visible).toBe(true)
  delete p.phone
  for (let time = 1146; time < 1760; time += 16) {
    draw(time)
    expect(phone.visible && view.pool.some(g => g.visible)).toBe(false)
  }
  expect(view.pool.filter(g => g.visible)).toHaveLength(1)
})
