import * as T from 'three'
import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { actorFor, skinned } from './cast-fixture'
import { posture } from '../src/party'
import { encodeStyle } from '../shared/style'

async function setup(name: string) {
  const actor = await actorFor(name)
  const g = new T.Group()
  g.add(actor.root)
  actor.fit([], -1, encodeStyle({ jacket: 3, footwear: 1 }))
  const game = new Game(51)
  game.join('test', 'Captain')
  game.setup()
  game.open()
  const w = game.s.world!
  const i = names.indexOf(name),
    p = w.people[i]
  p.seat = p.kart = p.held = -1
  p.inside = false
  p.speed = 0
  let time = 1
  function frame() {
    actor.animate(time, p.speed ? 'jog' : 'idle', 0, p.speed)
    posture(actor, g, p, i, w, time * 1000)
    g.updateMatrixWorld(true)
    time += 1 / 60
  }
  const foot = skinned(actor).find((m) => m.name === 'Wardrobe')!
  const pos = foot.geometry.getAttribute('position')
  const soles = Array.from({ length: pos.count }, (_, i) => i).filter((i) => pos.getY(i) < 0.025)
  const point = new T.Vector3()
  function floor() {
    let low = Infinity
    for (const i of soles)
      low = Math.min(low, foot.getVertexPosition(i, point).applyMatrix4(foot.matrixWorld).y)
    return low
  }
  return { actor, g, p, w, frame, floor }
}

it.each(names)('%s reaches a phone and returns to rest without a one-frame shoulder snap', async (name) => {
  const a = await actorFor(name)
  a.fit([])
  a.animate(1, 'idle')
  const b = a.j
  for (const [time, mode] of [
    [1, 'phone'],
    [1.6, 'blush'],
    [2.2, 'caught'],
    [2.8, 'idle'],
  ] as const) {
    for (let n = 1; n <= 36; n++) {
      const arm = b.upper_armL.quaternion.clone(),
        wrist = b.forearmL.quaternion.clone()
      const neck = b.head.quaternion.clone()
      a.animate(time + n / 60, mode)
      expect(arm.angleTo(b.upper_armL.quaternion)).toBeLessThan(0.4)
      expect(wrist.angleTo(b.forearmL.quaternion)).toBeLessThan(0.43)
      expect(neck.angleTo(b.head.quaternion)).toBeLessThan(0.16)
    }
    if (mode === 'phone') {
      const at = b.handL.getWorldPosition(new T.Vector3())
      const face = b.head.worldToLocal(at)
      expect(face.x).toBeGreaterThan(0.04)
      expect(face.x).toBeLessThan(0.195)
      expect(face.z).toBeGreaterThan(0.16)
      expect(face.z).toBeLessThan(0.44)
      expect(face.y).toBeGreaterThan(-0.31)
    }
  }
})

it.each(names)(
  '%s plants both feet while crouching and braces the hands without moving the game root',
  async (name) => {
    const { actor, g, p, frame, floor } = await setup(name)
    g.position.set(1, 0, -0.46)
    g.rotation.y = 0.37
    const original = g.position.clone()
    frame()
    p.stance = 'crouch'
    let dip = 0
    for (let n = 0; n < 42; n++) {
      const before = actor.model.position.y
      frame()
      const y = floor()
      expect(y).toBeGreaterThan(-0.012)
      expect(y).toBeLessThan(0.016)
      dip = Math.min(dip, actor.model.position.y)
      expect(Math.abs(before - actor.model.position.y)).toBeLessThan(0.098)
    }
    expect(dip).toBeLessThan(-0.32)
    p.stance = 'prone'
    for (let n = 0; n < 46; n++) frame()
    expect(g.position.distanceTo(original)).toBeLessThan(1e-6)
    for (const hand of [actor.j.handL, actor.j.handR]) {
      const wrist = hand.getWorldPosition(new T.Vector3())
      expect(wrist.y).toBeGreaterThan(0.01)
      expect(wrist.y).toBeLessThan(0.14)
    }
    expect(floor()).toBeGreaterThan(-0.018)
    expect(floor()).toBeLessThan(0.06)
    // The prone pose must also clear the ground at the chest and elbows.
    for (const mesh of skinned(actor)) {
      const point = new T.Vector3()
      const ids = mesh.geometry.index!.array.subarray(0, mesh.geometry.drawRange.count)
      let lowest = Infinity
      for (const v of new Set(ids))
        lowest = Math.min(lowest, mesh.getVertexPosition(v, point).applyMatrix4(mesh.matrixWorld).y)
      expect(lowest).toBeGreaterThan(-0.012)
    }
    p.stance = undefined
    for (let n = 0; n < 42; n++) frame()
    expect(g.position.distanceTo(original)).toBeLessThan(1e-6)
    expect(actor.model.position.y).toBeCloseTo(0, 2)
  },
)

it.each(names)(
  '%s holds the handset against the ear during a call, and puts it away afterward',
  async (name) => {
    const { actor, p, frame } = await setup(name)
    p.phone = { state: 'talking', cycle: 1, due: 0, message: 0 }
    for (let i = 0; i < 37; i++) frame()
    const phone = actor.j.handL.children.find((c) => c.visible)!
    const local = actor.j.head.worldToLocal(phone.getWorldPosition(new T.Vector3()))
    expect(local.x).toBeGreaterThan(0.08)
    expect(local.x).toBeLessThan(0.135)
    expect(Math.abs(local.y)).toBeLessThan(0.05)
    expect(Math.abs(local.z)).toBeLessThan(0.055)
    p.phone.state = 'quiet'
    for (let i = 0; i < 40; i++) frame()
    expect(phone.visible).toBe(false)
  },
)

it('keeps a support foot near one world point while strafing or walking backwards', async () => {
  for (const [dx, dz] of [
    [1, 0],
    [0, -1],
    [-0.8, 0.6],
  ]) {
    const { actor, g, p, frame } = await setup('Vince')
    p.speed = 1.7
    const left = actor.j.footL
    let stable = 0,
      best = 0
    for (let n = 0; n < 112; n++) {
      const last = left.getWorldPosition(new T.Vector3())
      g.position.x += (dx * 1.7) / 60
      g.position.z += (dz * 1.7) / 60
      frame()
      const ankle = left.getWorldPosition(new T.Vector3())
      if (n > 18 && ankle.y < 0.145 && last.distanceTo(ankle) < 0.012) stable++
      else stable = 0
      best = Math.max(best, stable)
    }
    expect(best).toBeGreaterThan(5)
  }
})

it.each(names)('%s lowers both hands to the street during a rescue', async (name) => {
  const { actor, p, frame, floor } = await setup(name)
  p.ring = {
    kind: 'phantom',
    id: 0,
    turn: 0,
    hits: 0,
    misses: 0,
    need: 1,
    start: 0,
    center: 0,
    half: 0,
    period: 500,
    angle: 0,
    helpers: 0,
    difficulty: 0,
  }
  for (let n = 0; n < 68; n++) {
    frame()
    if (n < 29) continue
    expect(floor()).toBeGreaterThan(-0.018)
    for (const side of ['L', 'R']) {
      const wrist = actor.j['hand' + side].getWorldPosition(new T.Vector3())
      expect(wrist.y).toBeLessThan(0.221)
      expect(wrist.y).toBeGreaterThan(0.092)
      expect(wrist.z).toBeGreaterThan(0.27)
    }
  }
})

it.each(names)('%s blinks naturally in play and keeps both eyes open for portraits', async (name) => {
  const actor = await actorFor(name)
  actor.fit([])
  const [base] = skinned(actor)
  const shader = {
    uniforms: {} as Record<string, { value: T.Vector2 }>,
    vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <color_fragment>',
  }
  ;(base.material as T.MeshStandardMaterial).onBeforeCompile(shader as never, null as never)
  const state = shader.uniforms.expression
  expect(state).toBeDefined()
  const mask = base.geometry.getAttribute('cloth')
  let moved = 0
  for (let i = 0; i < mask.count; i++) if (mask.getY(i)) moved++
  expect(moved).toBeGreaterThan(1650)
  expect(moved).toBeLessThan(2350)
  let shut = 0
  for (let t = 0; t < 630; t++) {
    actor.animate(t / 60, 'idle')
    if (state.value.x > 0.00017) shut++
  }
  expect(shut).toBeGreaterThan(2)
  expect(shut).toBeLessThan(24)
  actor.animate(12, 'caught')
  expect(state.value.y).toBeGreaterThan(0.002)
  actor.animate(12, 'portrait')
  expect(state.value.toArray()).toEqual([0, 0])
})
