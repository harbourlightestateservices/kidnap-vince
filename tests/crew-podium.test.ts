import * as T from 'three'
import { expect, it } from 'vitest'
import { names } from '../shared/data'
import { encodeStyle } from '../shared/style'
import { actorFor, skinned } from './cast-fixture'
import type { Actor } from '../src/actors'

it.each(names)('%s keeps a cheer within the group shot and plants both feet between pumps', async (name) => {
  const a = await actorFor(name)
  a.fit([], 1)
  let highest = -Infinity,
    lowest = Infinity,
    width = 0,
    slide = 0
  a.animate(10, 'idle')
  const feet = ['L', 'R'].map((side) => a.j['foot' + side].getWorldPosition(new T.Vector3()))
  for (let i = 0; i < 180; i++) {
    a.animate(10 + i / 60, 'cheer')
    let high = 0
    for (const [index, side] of ['L', 'R'].entries()) {
      const palm = a.j['hand' + side].getWorldPosition(new T.Vector3())
      const tip = a.j['hand' + side].localToWorld(new T.Vector3(index ? -0.017 : 0.017, -0.151, 0.037))
      expect(Math.abs(tip.x), 'hand swings into neighbour').toBeLessThan(0.426)
      if (i < 25) continue
      width = Math.max(width, Math.abs(palm.x))
      high = Math.max(high, palm.y)
      slide = Math.max(slide, feet[index].distanceTo(a.j['foot' + side].getWorldPosition(new T.Vector3())))
    }
    if (i >= 25) {
      highest = Math.max(highest, high)
      lowest = Math.min(lowest, high)
    }
  }
  expect(slide, 'floating above floor').toBeLessThan(0.005)
  expect(highest - lowest, 'visible arm movement').toBeGreaterThan(0.13)
  expect(highest).toBeGreaterThan(1.742)
  expect(width, 'overlap with adjacent player').toBeLessThan(0.365)
})

it.each(names)(
  '%s touches the side of the head after a miss, glances back up and releases smoothly',
  async (name) => {
    const a = await actorFor(name)
    a.fit([], 0)
    let near = Infinity,
      deep = -Infinity,
      low = Infinity,
      shoulder = 0
    for (let i = 0; i < 300; i++) {
      const prior = a.j.upper_armL.quaternion.clone()
      a.animate(2.4 + i / 60, i === 0 || i > 260 ? 'idle' : 'blush')
      shoulder = Math.max(shoulder, prior.angleTo(a.j.upper_armL.quaternion))
      if (i < 34 || i > 250) continue
      for (const side of ['L', 'R']) {
        const hand = a.j['hand' + side].getWorldPosition(new T.Vector3())
        const at = a.j.head.worldToLocal(hand)
        near = Math.min(near, at.length())
        if (at.length() < 0.231) {
          expect(Math.abs(at.x), 'hand covers the face').toBeGreaterThan(0.133)
          const tip = a.j['hand' + side].localToWorld(
            new T.Vector3(side === 'L' ? 0.017 : -0.017, -0.151, 0.037),
          )
          expect(Math.abs(a.j.head.worldToLocal(tip).x), 'fingers pass through head').toBeGreaterThan(0.104)
        }
      }
      deep = Math.max(deep, a.j.head.rotation.x)
      low = Math.min(low, a.j.head.rotation.x)
    }
    expect(near).toBeLessThan(0.222)
    expect(near).toBeGreaterThan(0.157)
    expect(deep - low).toBeGreaterThan(0.111)
    expect(shoulder, 'no pop into idle').toBeLessThan(0.4)
    for (const side of ['L', 'R']) {
      const palm = a.j['hand' + side].getWorldPosition(new T.Vector3())
      expect(palm.y).toBeLessThan(1.14)
    }
  },
)

it.each(names)('%s holds a group pose for a still photo and eases out of a knee dip', async (name) => {
  const a = await actorFor(name)
  a.fit([])
  // A camera cut can capture its first frame without a lead-in.
  a.animate(0, 'cheer')
  const still = a.j.handL.getWorldPosition(new T.Vector3())
  a.animate(8, 'cheer')
  expect(a.j.handL.getWorldPosition(new T.Vector3()).distanceTo(still)).toBeLessThan(0.02)
  a.animate(9, 'idle')
  for (let k = 0; k <= 72; k++) a.animate(9 + k / 60, 'blush')
  const low = a.model.position.y
  expect(low).toBeLessThan(-0.025)
  a.animate(9 + 73 / 60, 'idle')
  expect(Math.abs(a.model.position.y - low)).toBeLessThan(0.012)
})

it.each(names)('%s poses for the wedding photo without crowding the adjacent tuxedo', async (name) => {
  const a = await actorFor(name)
  a.fit([], 1, '', true)
  a.root.position.set(-1.077, 0.006, -0.163)
  a.root.rotation.y = 0.184
  const point = (key: string, tip = false) => {
    const p = tip ? new T.Vector3(key.endsWith('L') ? 0.017 : -0.017, -0.151, 0.037) : new T.Vector3()
    return a.root.worldToLocal(a.j[key].localToWorld(p))
  }
  const snapshot = (t: number, reduced: boolean) => {
    a.animate(reduced ? 0 : t, 'idle')
    a.photo(t, reduced)
    return ['handL', 'handR'].map((key) => point(key, true))
  }
  const still = snapshot(4, true)
  const later = snapshot(11, true)
  for (let j = 0; j < 2; j++) expect(still[j].distanceTo(later[j])).toBeLessThan(0.0001)
  const feet = ['L', 'R'].map((side) => point('foot' + side))
  const skin = skinned(a).find((mesh) => mesh.name !== 'Wardrobe')!
  const revision = skin.geometry.index!.version
  let width = 0,
    lowest = Infinity,
    highest = -Infinity,
    lift = 0,
    travel = 0,
    gesture = 0
  let prior: T.Vector3[] | undefined
  for (let i = 0; i <= 180; i++) {
    const tips = snapshot(21 + i / 30, false)
    const face = point('head')
    const wrists = ['L', 'R'].map((side) => point('hand' + side))
    const high = Math.max(...wrists.map((p) => p.y - face.y))
    highest = Math.max(highest, high)
    lowest = Math.min(lowest, high)
    for (const [j, side] of ['L', 'R'].entries()) {
      width = Math.max(width, Math.abs(tips[j].x), Math.abs(wrists[j].x), Math.abs(point('forearm' + side).x))
      lift = Math.max(lift, feet[j].distanceTo(point('foot' + side)))
      if (prior) travel = Math.max(travel, prior[j].distanceTo(tips[j]))
      gesture = Math.max(gesture, still[j].distanceTo(tips[j]))
    }
    prior = tips
  }
  expect(width, 'touching neighbour').toBeLessThan(0.366)
  expect(lift).toBeLessThan(0.003)
  expect(travel, 'snap').toBeLessThan(0.043)
  expect(skin.geometry.index!.version, 'duplicate mesh uploads').toBe(revision)
  if (name === 'Vince') {
    expect(lowest, 'the groom alone waves').toBeGreaterThan(-0.113)
    expect(gesture, 'wave').toBeGreaterThan(0.075)
  } else {
    expect(highest, 'other poses stay below the faces').toBeLessThan(-0.179)
    expect(lowest, 'hands posed, not dangling').toBeGreaterThan(-0.617)
    expect(gesture, 'breathing').toBeGreaterThan(0.012)
  }
})

it.each(names)('%s keeps the bent forearms outside the torso for a formal photo', async (name) => {
  const a = await actorFor(name)
  a.fit([], 1, '', true)
  const body = skinned(a).find((m) => m.name !== 'Wardrobe')!
  const pos = body.geometry.getAttribute('position'),
    joint = body.geometry.getAttribute('skinIndex')
  const torso = Array.from({ length: pos.count }, (_, i) => i).filter(
    (i) => joint.getX(i) < 6 && pos.getY(i) > 0.8 && pos.getY(i) < 1.59,
  )
  const point = new T.Vector3(),
    closest = new T.Vector3()
  let clearance = Infinity
  for (const t of [0, 1.13, 2.14, 3.17, 4.12]) {
    a.animate(t, 'idle')
    a.photo(t, false)
    a.root.updateMatrixWorld(true)
    for (const d of ['L', 'R']) {
      const elbow = a.j['forearm' + d].getWorldPosition(new T.Vector3())
      const wrist = a.j['hand' + d].getWorldPosition(new T.Vector3())
      const line = new T.Line3(elbow, wrist)
      for (const i of torso) {
        body.getVertexPosition(i, point).applyMatrix4(body.matrixWorld)
        clearance = Math.min(clearance, line.closestPointToPoint(point, true, closest).distanceTo(point))
      }
    }
  }
  expect(clearance).toBeGreaterThan(0.065)
})

function sample(a: Actor, t: number, rank: number, reduced = false) {
  a.animate(reduced ? 0 : t + names.indexOf(a.name) * 0.14, 'idle')
  a.celebrate(t, rank, reduced)
  a.root.updateMatrixWorld(true)
  const point = (key: string) => new T.Vector3().setFromMatrixPosition(a.j[key].matrixWorld)
  return {
    hands: [point('handL'), point('handR')],
    tips: ['L', 'R'].map((side, i) =>
      new T.Vector3(i ? -0.017 : 0.017, -0.151, 0.037).applyMatrix4(a.j['hand' + side].matrixWorld),
    ),
    feet: [point('footL'), point('footR')],
    elbows: [point('forearmL'), point('forearmR')],
    head: point('head'),
    eye: a.j.head.rotation.x,
    chest: a.j.chest.quaternion.clone(),
  }
}

it.each(names)(
  '%s celebrates within a single podium step and stays grounded while pumping both arms',
  async (name) => {
    const actor = await actorFor(name)
    actor.fit([], -1, encodeStyle({ jacket: 1, footwear: 1 }))
    const root = actor.root.position.clone()
    const skin = skinned(actor).find((m) => m.name !== 'Wardrobe')!
    for (let rank = 0; rank < 3; rank++) {
      let floorSlide = 0,
        reach = 0,
        depth = 0,
        top = 0,
        travel = 0,
        flex = 0
      let previous = sample(actor, 0, rank)
      const feet = previous.feet
      const revision = skin.geometry.index!.version
      for (let frame = 1; frame <= 282; frame++) {
        const now = sample(actor, frame / 60, rank)
        for (let i = 0; i < 2; i++) {
          const hand = now.hands[i],
            elbow = now.elbows[i],
            tip = now.tips[i]
          floorSlide = Math.max(floorSlide, now.feet[i].distanceTo(feet[i]))
          reach = Math.max(reach, Math.abs(hand.x), Math.abs(elbow.x), Math.abs(tip.x))
          depth = Math.max(depth, Math.abs(hand.z), Math.abs(elbow.z), Math.abs(tip.z))
          top = Math.max(top, hand.y, tip.y)
          travel = Math.max(travel, tip.distanceTo(previous.tips[i]))
          flex = Math.max(flex, tip.clone().sub(hand).angleTo(hand.clone().sub(elbow)))
        }
        previous = now
      }
      expect(floorSlide, 'sliding feet').toBeLessThan(0.003)
      expect(skin.geometry.index!.version, 're-uploaded the entire character during the pose').toBe(revision)
      expect(flex, 'overflexed wrist').toBeLessThan(1.07)
      expect(reach, 'overlapping podium neighbours').toBeLessThan(0.62)
      expect(depth, 'camera clearance').toBeLessThan(0.47)
      expect(top, 'cropped wrist').toBeLessThan(2.3)
      expect(travel, 'hand pop on adjacent frames').toBeLessThan(0.122)
      expect(actor.root.position.equals(root)).toBe(true)
    }
  },
)

it.each(names)(
  '%s salutes the crowd, applauds the winner or recovers from a miss before the photo',
  async (name) => {
    const actor = await actorFor(name)
    actor.fit([], 4)
    const gold = sample(actor, 4.3, 0)
    expect(Math.max(...gold.hands.map((v) => v.y))).toBeGreaterThan(gold.head.y + 0.078)
    let open = 0,
      claps = 0,
      closed = false
    for (let n = 8; n <= 84; n++) {
      const s = sample(actor, n / 30, 1)
      const apart = s.hands[0].distanceTo(s.hands[1])
      if (n > 28) open = Math.max(open, apart)
      if (apart < 0.141 && !closed) {
        claps++
        closed = true
      }
      if (apart > 0.286) closed = false
    }
    expect(open).toBeGreaterThan(0.286)
    expect(claps, 'applause').toBeGreaterThanOrEqual(2)
    const miss = sample(actor, 1.05, 2)
    const ready = sample(actor, 4.13, 2)
    expect(miss.eye - ready.eye).toBeGreaterThan(0.15)
    expect(miss.chest.angleTo(ready.chest)).toBeGreaterThan(0.14)
    expect(
      ready.hands[0].distanceTo(gold.hands[0]) + ready.hands[1].distanceTo(gold.hands[1]),
    ).toBeGreaterThan(0.39)
  },
)

it.each(names)(
  '%s holds the same camera-ready pose in reduced motion, then returns to idle',
  async (name) => {
    const actor = await actorFor(name)
    actor.fit([])
    actor.animate(0, 'idle')
    const relaxed = actor.j.handL.getWorldPosition(new T.Vector3())
    for (let rank = 0; rank < 3; rank++) {
      const early = sample(actor, 0.05, rank, true)
      const late = sample(actor, 4.66, rank, true)
      for (let j = 0; j < 2; j++) expect(early.hands[j].distanceTo(late.hands[j])).toBeLessThan(0.00001)
      expect(early.head.distanceTo(late.head)).toBeLessThan(0.00001)
    }
    actor.animate(0, 'idle')
    expect(relaxed.distanceTo(actor.j.handL.getWorldPosition(new T.Vector3()))).toBeLessThan(0.0001)
  },
)
