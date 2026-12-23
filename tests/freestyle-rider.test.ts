import { expect, it } from 'vitest'
import * as T from 'three'
import { names } from '../shared/data'
import { practice } from '../shared/festival'
import alpine from '../shared/festival/alpine'
import { runAt } from '../shared/festival/alpine-course'
import { Course } from '../src/festival/alpine-course'
import { track } from '../src/festival/alpine-land'
import { startSet, inputStyle } from '../shared/festival/freestyle'
import { Athlete, type MountainFrame } from '../src/festival/alpine-rider'
import { ModelKit } from '../src/festival/kit'
import { actorFor as cast } from './cast-fixture'
import { skateRider } from '../src/festival/skate-rider'
import { Arena } from '../src/festival/sports-art'
import { startRider } from '../shared/festival/skater'

const place = (o: T.Object3D) => o.getWorldPosition(new T.Vector3())
it('lets the buoy give way to the nose before the board crosses, then return to its original gate', () => {
  const kit = new ModelKit(),
    scene = new T.Scene(),
    run = runAt(53)
  const course = new Course(kit, scene, run, 8)
  const m = course.markers[0],
    post = scene.getObjectByName('buoy0L')!
  const x = m.x - m.radius,
    origin = track(run, m.s, x, 0, 1)
  const move = (s: number, riderX: number) => course.draw(s, 1, new T.Vector3(), riderX, 0)
  move(m.s - 1.2, m.x)
  expect(post.position.x).toBeCloseTo(origin.x, 4)
  move(m.s - 1.2, x + 0.1)
  expect(origin.x - post.position.x).toBeGreaterThan(0.61)
  expect(post.rotation.z).toBeGreaterThan(0.19)
  move(m.s, x - 0.06)
  expect(origin.x - post.position.x).toBeGreaterThan(0.7)
  move(m.s + 5, x)
  expect(post.position.x).toBeCloseTo(origin.x, 4)
  expect(course.markers[0].x - m.radius).toBe(x)
  kit.dispose()
})

it.each(names)('keeps both steering cords in %s’s hands through a sled kick and carve', async (name) => {
  const actor = await cast(name)
  const kit = new ModelKit(),
    run = runAt(57)
  const rider = new Athlete(kit, new T.Scene(), run, { actors: [actor], low: false }, 0, true)
  const p = alpine.init(practice(57, alpine.duration)).crew[0]!
  Object.assign(p, { s: 80, x: -1, move: 6000 })
  for (const direction of [-1, 0, 1]) {
    p.vx = direction * run.steer * 0.78
    const bias = []
    for (const t of [6000, 6310, 6740]) {
      rider.draw(p, t, false, true, false)
      for (const [side, sign] of [
        ['L', -1],
        ['R', 1],
      ] as const) {
        const line = rider.root.getObjectByName('rein' + side)!
        const wrist = rider.root.getObjectByName('hand' + side)!
        const palm = wrist.localToWorld(new T.Vector3(sign * 0.01, -0.08, 0.009))
        const end = line.localToWorld(new T.Vector3(0, 0.5, 0))
        const start = line.localToWorld(new T.Vector3(0, -0.5, 0))
        expect(end.distanceTo(palm)).toBeLessThan(0.025)
        expect(
          line.parent!.worldToLocal(start).distanceTo(new T.Vector3(sign * 0.272, 0.272, -1.215)),
        ).toBeLessThan(0.01)
        if (side === 'L') bias.push(line.scale.y)
      }
    }
    expect(Math.abs(bias[0] - bias[1])).toBeGreaterThan(0.035)
  }
  rider.dispose()
  kit.dispose()
})
it.each(names)(
  'keeps %s planted on a skate deck and reaches all four grabs in switch and regular',
  async (name) => {
    const actor = await cast(name)
    type Frame = Parameters<typeof skateRider>[1]
    const frame = {
      actors: [actor],
      low: false,
      s: { players: [] },
      event: { elapsed: 7600 },
      time: 7600,
    } as unknown as Frame
    const stage = new Arena(frame, 1)
    const rider = skateRider(stage, frame, 0)
    const st = startRider(5)
    const trucks = rider.ride.getObjectByName('trucks')!
    const local = (joint: string) => trucks.worldToLocal(place(rider.ride.getObjectByName(joint)!))
    const height = place(actor.j.footL).y
    for (const stance of [1, -1]) {
      Object.assign(st, { air: true, y: 1.24, takeoff: 7050, catchAt: 7320, stance })
      for (const grab of ['Indy', 'Melon', 'Nosegrab', 'Tailgrab']) {
        st.grab = grab
        rider.draw(frame, st)
        for (const side of ['L', 'R']) {
          const foot = rider.ride.getObjectByName('foot' + side)!
          const sole = trucks.worldToLocal(foot.localToWorld(new T.Vector3(0, -height, 0.06)))
          expect(Math.abs(sole.y - 0.026), grab + ' sole').toBeLessThan(0.022)
          expect(Math.abs(sole.x)).toBeLessThan(0.026)
          expect(Math.abs(Math.abs(sole.z) - 0.242)).toBeLessThan(0.027)
        }
        const rear = grab === 'Indy' || grab === 'Tailgrab'
        const hand = local(rear === stance > 0 ? 'handR' : 'handL')
        const end = grab === 'Nosegrab' ? -1 : grab === 'Tailgrab' ? 1 : 0
        const target = new T.Vector3(
          grab === 'Melon' ? -0.129 : end ? 0.035 : 0.129,
          end ? 0.071 : 0.018,
          end * stance * 0.456,
        )
        expect(hand.distanceTo(target), grab + ' ' + stance).toBeLessThan(0.126)
      }
    }
    rider.dispose()
    stage.dispose()
  },
)

it.each(names)('keeps %s on the tow line through a one-handed grab', async (name) => {
  const actor = await cast(name)
  const kit = new ModelKit()
  const run = runAt(54)
  const model = new Athlete(kit, new T.Scene(), run, { actors: [actor], low: false }, 0, true)
  const p = alpine.init(practice(54, alpine.duration)).crew[0]!
  const bar = model.root.getObjectByName('towBar')!,
    gear = bar.parent!
  const wrist = (side: string) => gear.worldToLocal(place(model.root.getObjectByName('hand' + side)!))
  Object.assign(p, { s: 52, x: 2, vx: -3, jump: 6200, move: 6400, y: 1 })
  for (const t of [6200, 6500, 6736, 6880, 7280]) {
    model.draw(p, t, false, true, false)
    const grip = (x: number) => bar.position.clone().add(new T.Vector3(x, 0, 0))
    expect(wrist('R').distanceTo(grip(0.227)), 'tow hand ' + t).toBeLessThan(0.11)
    if (t === 6200 || t === 7280) expect(wrist('L').distanceTo(grip(-0.227))).toBeLessThan(0.122)
    if (t === 6736) expect(wrist('L').distanceTo(new T.Vector3(-0.29, 0.12, 0.175))).toBeLessThan(0.167)
    expect(model.hand.distanceTo(bar.localToWorld(new T.Vector3(0, 0, -0.296)))).toBeLessThan(0.01)
  }
  model.dispose()
  kit.dispose()
})
it.each(names)('keeps %s in both bindings and the poles in hand through snow tricks', async (name) => {
  const actor = await cast(name)
  const kit = new ModelKit()
  const scene = new T.Scene()
  const frame = { actors: [actor], low: false } satisfies Pick<MountainFrame, 'actors' | 'low'>
  for (const stop of [55, 56] as const) {
    const run = runAt(stop)
    const model = new Athlete(kit, scene, run, frame, 0, true)
    const r = alpine.init(practice(stop, alpine.duration)).crew[0]!
    const left = model.root.getObjectByName('footL')!
    const right = model.root.getObjectByName('footR')!
    const ankle = (bone: T.Object3D) =>
      bone.localToWorld(new T.Vector3(0, -actor.j.footL.getWorldPosition(new T.Vector3()).y, 0.06))
    Object.assign(r, { s: 64, vx: 4.3, park: 'big air', jump: 6500, y: 3 })
    for (const key of ['pop', 'kick', 'heel', 'varial']) {
      startSet(run, r, r.jump, 0)
      inputStyle(run, r, 0, 'style:' + key, r.jump, 0)
      for (const phase of [0, 0.5, 0.94]) {
        model.draw(r, r.jump + r.set!.duration * phase, false, true, false)
        for (const [j, foot] of [left, right].entries()) {
          const side = j ? 'R' : 'L'
          const board = model.root.getObjectByName(stop === 55 ? 'ski' + side : 'board')!
          const joint = board.worldToLocal(ankle(foot))
          expect(Math.abs(joint.x), key + ' across').toBeLessThan(0.038)
          expect(Math.abs(joint.y - (stop === 55 ? 0.08 : 0.169)), key + ' height').toBeLessThan(0.032)
          expect(Math.abs(joint.z - (stop === 55 ? 0 : j ? -0.293 : 0.293)), key + ' along').toBeLessThan(
            0.042,
          )
          if (stop === 55) {
            const hand = model.root.getObjectByName('hand' + side)!
            const pole = model.root.getObjectByName('pole' + side)!
            expect(place(hand).distanceTo(place(pole)), key + ' pole').toBeLessThan(0.101)
          }
        }
      }
    }
    model.dispose()
  }
  kit.dispose()
})

it('brings the rear palm to the toe edge for an Indy, then extends it before landing', async () => {
  const actor = await cast(names[0])
  const kit = new ModelKit()
  const frame = { actors: [actor], low: true } satisfies Pick<MountainFrame, 'actors' | 'low'>
  const run = runAt(56)
  const model = new Athlete(kit, new T.Scene(), run, frame, 0, true)
  const p = alpine.init(practice(56, alpine.duration)).crew[0]!
  Object.assign(p, { s: 52, park: 'big air', jump: 5400, y: 3 })
  startSet(run, p, 5400, 0)
  inputStyle(run, p, 0, 'style:pop', 5400, 0)
  const hand = model.root.getObjectByName('handL')!
  const board = model.root.getObjectByName('board')!
  const reach = (time: number) => {
    model.draw(p, time, false, true, false)
    return board.worldToLocal(place(hand)).distanceTo(new T.Vector3(-0.15, 0.075, 0.04))
  }
  expect(reach(5570)).toBeLessThan(0.155)
  expect(reach(5900)).toBeGreaterThan(0.54)
  model.dispose()
  kit.dispose()
})
