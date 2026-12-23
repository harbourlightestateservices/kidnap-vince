import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { expect, it, vi } from 'vitest'
import { Game } from '../server/game'
import { beginFestival, festivalInput } from '../server/festival'
import { Actor } from '../src/actors'
import { FlyingCast } from '../src/festival/dive-rig'
import { encodeStyle } from '../shared/style'
import { names } from '../shared/data'
import dive, { type DiveState } from '../shared/festival/dive'
import { practice } from '../shared/festival'

it('freezes an active flight through a street raid, restores the precise clock and accepts the next command', () => {
  const g = new Game(57)
  g.join('host', 'Ace')
  g.s.full = true
  g.setup()
  g.open()
  const t = g.street!,
    w = t.w
  delete w.hunt
  delete w.chase
  w.join = true
  w.trip = w.stop = 14
  w.sign = 'Cloud Nine'
  t.step('road')
  t.syncSeats()
  g.s.sus = 0
  expect(beginFestival(t)).toBe(true)
  const next = (ms: number) => {
    for (let i = 0; i < ms; i += 50) g.advance(g.now + 50)
  }
  next(13800)
  const event = w.festival!,
    d = event.data as DiveState
  expect(event.kind).toBe('dive')
  expect(d.wave).toBe(1)
  const before = JSON.stringify(event),
    left = w.limit - g.now,
    elapsed = g.now - w.goal
  t.raid.begin()
  expect(w.raid?.interrupted).toBe('activity')
  next(2800)
  festivalInput(t, 0, 'roll')
  expect(JSON.stringify(w.festival)).toBe(before)
  t.raid.finish()
  for (let i = 0; i < 80 && w.raid; i++) next(50)
  expect(w.raid).toBeUndefined()
  expect(w.step).toBe('activity')
  expect(JSON.stringify(w.festival)).toBe(before)
  expect(w.limit - g.now).toBe(left)
  expect(g.now - w.goal).toBe(elapsed)
  festivalInput(t, 0, 'roll')
  expect(d.crew[0].roll).toBe(event.elapsed)
  next(3550)
  expect(d.wave).toBe(2)
})

it.each(names)('restores %s after a late join during a roll and a raid during deployment', async (name) => {
  const g = new Game(777),
    s = g.s,
    i = names.indexOf(name)
  const bytes = readFileSync('public/cast/' + name + '.glb')
  const model = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const mock = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValueOnce(model)
  const world = new T.Scene(),
    actor = new Actor(world, name)
  try {
    await actor.load()
  } finally {
    mock.mockRestore()
  }
  expect(actor.missing).toBe(false)
  s.players[i].style = encodeStyle({ hat: 3, skin: 3, hair: 4, beard: 5, glasses: 3 })
  actor.fit(s.players[i].gear, s.outfit, s.players[i].style)
  actor.animate(2, 'idle')
  const extras = actor.extras.slice()
  const head = actor.j.head.quaternion.clone()
  let source!: T.SkinnedMesh
  const clothing: T.SkinnedMesh[] = []
  actor.model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return
    if (o.name === 'Wardrobe') clothing.push(o)
    else source = o
  })
  expect(clothing.length).toBeGreaterThan(0)
  const clothWeights = clothing.map((o) => o.geometry.getAttribute('skinWeight'))
  const geometry = source.geometry,
    weights = geometry.getAttribute('skinWeight')
  const before = geometry.index!.array.slice()
  const limit = geometry.drawRange.count
  const disposed = vi.fn()
  geometry.addEventListener('dispose', disposed)
  for (const item of extras) item.userData.customShape?.addEventListener('dispose', disposed)
  const p = dive.init(practice(14, dive.duration, 777)).crew[i]
  Object.assign(p, { jump: 345, roll: 11400, vx: 3 })
  const scene = new T.Scene()
  for (const [time, opened] of [
    [11531, 0],
    [43301, 1],
  ]) {
    const rig = new FlyingCast(scene, actor, s, i)
    rig.move(p, i, time, 0.055, opened, false)
    let flying!: T.SkinnedMesh
    const layers: T.SkinnedMesh[] = []
    rig.root.traverse((o) => {
      if (!(o instanceof T.SkinnedMesh)) return
      if (o.name === 'Wardrobe') layers.push(o)
      else flying = o
    })
    expect(layers).toHaveLength(clothing.length)
    for (const [index, layer] of layers.entries()) {
      expect(layer.geometry === clothing[index].geometry).toBe(true)
      expect(layer.geometry.getAttribute('skinWeight') === clothWeights[index]).toBe(true)
      expect(layer.skeleton === clothing[index].skeleton).toBe(false)
      expect(layer.skeleton.bones.every((b) => flying.skeleton.bones.includes(b))).toBe(true)
    }
    expect(flying.geometry === geometry).toBe(true)
    expect(flying.skeleton === source.skeleton).toBe(false)
    expect(flying.skeleton.bones.some((b) => source.skeleton.bones.includes(b))).toBe(false)
    expect(flying.geometry.getAttribute('skinWeight') === weights).toBe(false)
    expect(rig.eye.toArray().every(Number.isFinite)).toBe(true)
    rig.dispose()
    expect(scene.children).toHaveLength(0)
    expect(actor.root.parent === world && actor.model.parent === actor.root).toBe(true)
    expect(actor.extras.every((a, j) => a === extras[j] && a.parent)).toBe(true)
    expect(actor.j.head.quaternion.equals(head)).toBe(true)
    expect(geometry.getAttribute('skinWeight') === weights).toBe(true)
    expect(geometry.index!.array.every((n, j) => before[j] === n)).toBe(true)
    expect(geometry.drawRange.count).toBe(limit)
    expect(disposed).not.toHaveBeenCalled()
  }
})
