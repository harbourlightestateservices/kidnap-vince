import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { expect, it, vi } from 'vitest'
import { names } from '../shared/data'
import { decodeStyle, encodeStyle, normalizeStyle, styleFields, styleOptions } from '../shared/style'
import { Game } from '../server/game'
import { Actor } from '../src/actors'
import { sculpts } from '../src/stylist-mesh'
import { swatches } from '../src/stylist-colors'

const look = encodeStyle({
  skin: 4,
  eyes: 7,
  cut: 3,
  hair: 5,
  beard: 4,
  whiskers: 4,
  hat: 1,
  glasses: 3,
  ears: 2,
  wrist: 1,
  shirt: 3,
  print: 2,
  pants: 8,
  shoes: 12,
})

it('packs each valid choice and accepts only complete, bounded appearance codes', () => {
  expect(look).toHaveLength(16)
  expect(encodeStyle({})).toBe('')
  expect(normalizeStyle('0'.repeat(16))).toBe('')
  for (const field of styleFields) {
    const n = styleOptions[field].length
    for (let i = 0; i < n; i++) expect(decodeStyle(encodeStyle({ [field]: i }))[field]).toBe(i)
    expect(encodeStyle({ [field]: n })).toBe('')
  }
  for (const [field, colors] of Object.entries(swatches)) {
    expect(colors).toHaveLength(styleOptions[field as keyof typeof swatches].length)
  }
  for (const bad of [
    null,
    {},
    [],
    123,
    look + '0',
    look.slice(1),
    'z'.repeat(16),
    look.toUpperCase(),
    '-'.repeat(16),
    '🔆'.repeat(8),
    '1'.repeat(10000),
  ]) {
    expect(normalizeStyle(bad)).toBe('')
  }
})

it('keeps appearance personal and lobby-only through disconnects, seat changes and rematches', () => {
  const g = new Game(123)
  g.join('owner', 'Skipper')
  g.join('guest', 'Mate')
  const owner = g.seat('owner')!
  const guest = g.seat('guest')!
  const gear = owner.gear.slice(),
    outfit = g.s.outfit
  g.input('owner', { type: 'style', value: look })
  g.input('guest', { type: 'style', value: { id: owner.id, style: look } })
  expect(owner.style).toBe(look)
  expect(guest.style).toBeFalsy()
  expect(owner.gear).toEqual(gear)
  expect(g.s.outfit).toBe(outfit)
  g.drop('owner')
  g.join('owner', 'Skipper')
  expect(g.seat('owner')!.style).toBe(look)
  g.reset()
  expect(g.seat('owner')!.style).toBe(look)
  const released = g.seat('owner')!
  g.input('owner', { type: 'claim', value: 'Vince' })
  expect(g.seat('owner')!.id).toBe('Vince')
  expect(released.style).toBeFalsy()
  expect(g.seat('owner')!.style).toBeFalsy()
  g.input('owner', { type: 'style', value: look })
  g.phase('VOTE', 15000)
  g.input('owner', { type: 'style', value: '', epoch: g.s.epoch })
  expect(g.seat('owner')!.style).toBe(look)
})

async function load(name: string) {
  const bytes = readFileSync('public/cast/' + name + '.glb')
  const model = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const mock = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValueOnce(model)
  const actor = new Actor(new T.Scene(), name)
  try {
    await actor.load()
  } finally {
    mock.mockRestore()
  }
  expect(actor.missing).toBe(false)
  let mesh!: T.SkinnedMesh
  actor.model.traverse((o) => {
    if (o instanceof T.SkinnedMesh) mesh = o
  })
  expect(mesh.geometry.getAttribute('position').count).toBe(sculpts[name].vertices)
  return { actor, mesh }
}
function bytes(attribute: T.BufferAttribute | T.InterleavedBufferAttribute) {
  return Buffer.from(attribute.array.buffer, attribute.array.byteOffset, attribute.array.byteLength)
}

it.each(names)(
  '%s retains the sculpt, changes visible features, and resets to the original buffers',
  async (name) => {
    const { actor, mesh } = await load(name)
    const g = mesh.geometry
    const positions = Buffer.from(bytes(g.getAttribute('position')))
    const colors = Buffer.from(bytes(g.getAttribute('color')))
    const weights = Buffer.from(bytes(g.getAttribute('skinWeight')))
    const index = Buffer.from(bytes(g.index!))
    actor.fit([], -1, encodeStyle({ eyes: 3 }))
    const eyes = bytes(g.getAttribute('color'))
    let painted = 0
    for (let i = 0; i < eyes.length; i += 4) if (eyes[i] !== colors[i]) painted++
    expect(painted).toBe(name === 'Brandon' ? 230 : 210)
    actor.fit([], -1, look)
    expect(bytes(g.getAttribute('color')).equals(colors)).toBe(false)
    expect(g.drawRange.count).toBeLessThan(g.index!.count)
    const head = actor.extras.find((a) => a.userData.customShape)
    expect(head?.parent).toBe(actor.j.head)
    const custom = head!.userData.customShape as T.BufferGeometry
    expect(custom.getAttribute('position').array.every(Number.isFinite)).toBe(true)
    const dispose = vi.fn()
    custom.addEventListener('dispose', dispose)
    actor.fit([], 0, look)
    expect(dispose).toHaveBeenCalledTimes(1)
    const voted = Buffer.from(bytes(g.getAttribute('color')))
    actor.fit([], 0, encodeStyle({ ...decodeStyle(look), shirt: 9, print: 5 }))
    expect(bytes(g.getAttribute('color')).equals(voted)).toBe(true)
    actor.fit([2, 3], 1, look)
    expect(actor.extras.some((o) => o.userData.id === 3 && o.parent === actor.j.head)).toBe(true)
    actor.animate(1, 'wave')
    actor.fit([], -1, '')
    actor.animate(2, 'idle')
    expect(actor.extras).toHaveLength(0)
    expect(g.drawRange.count).toBe(Infinity)
    expect(bytes(g.index!).equals(index)).toBe(true)
    expect(bytes(g.getAttribute('position')).equals(positions)).toBe(true)
    expect(bytes(g.getAttribute('color')).equals(colors)).toBe(true)
    expect(bytes(g.getAttribute('skinWeight')).equals(weights)).toBe(true)
  },
)

it.each(names)('%s stays visible through extreme poses and is culled outside the camera', async (name) => {
  const { actor, mesh } = await load(name)
  const bounds = mesh.boundingSphere!
  expect(mesh.frustumCulled).toBe(true)
  const point = new T.Vector3()
  const vertices = mesh.geometry.getAttribute('position').count
  let reach = 0
  actor.fit([], -1, look)
  for (const mode of ['jog', 'cheer', 'sit', 'throw', 'wave', 'bull', 'idle']) {
    for (let i = 0; i < 10; i++) actor.animate(i / 20, mode, 1, 5.6, mode === 'idle' ? 0.55 : 0)
    actor.root.updateMatrixWorld(true)
    for (let i = 0; i < vertices; i++)
      reach = Math.max(reach, bounds.center.distanceTo(mesh.getVertexPosition(i, point)))
  }
  expect(reach).toBeLessThan(bounds.radius)
  const camera = new T.PerspectiveCamera(71, 1, 0.03, 145)
  const frustum = new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  actor.root.position.set(0, 0, -7)
  actor.root.updateMatrixWorld(true)
  expect(frustum.intersectsObject(mesh)).toBe(true)
  actor.root.position.set(32, 0, -7)
  actor.root.updateMatrixWorld(true)
  expect(frustum.intersectsObject(mesh)).toBe(false)
  actor.root.position.set(0, 0, -500)
  actor.root.updateMatrixWorld(true)
  expect(frustum.intersectsObject(mesh)).toBe(false)
})

it.each(names)(
  '%s grounds the skinned shoes and keeps the knees moving through the sprint transition',
  async (name) => {
    const { actor, mesh } = await load(name)
    const positions = mesh.geometry.getAttribute('position'),
      soles: number[] = []
    for (let i = 0; i < positions.count; i++) if (positions.getY(i) < 0.035) soles.push(i)
    expect(soles.length).toBeGreaterThan(20)
    const point = new T.Vector3()
    const limits: number[] = []
    let previous = 0,
      delta = 0,
      peak = 0
    for (let frame = 0; frame < 200; frame++) {
      const speed = frame < 72 ? 1.7 : frame < 128 ? 3.62 : 5.6
      actor.animate(1 + frame / 60, 'jog', 0, speed)
      actor.root.updateMatrixWorld(true)
      let y = Infinity
      for (const v of soles)
        y = Math.min(y, mesh.getVertexPosition(v, point).applyMatrix4(mesh.matrixWorld).y)
      limits.push(y)
      const angle = actor.j.shinL.rotation.x
      if (frame > 1) peak = Math.max(peak, Math.abs(angle - previous - delta))
      delta = angle - previous
      previous = angle
    }
    expect(Math.min(...limits)).toBeGreaterThan(-0.02)
    expect(Math.max(...limits.slice(0, 72))).toBeLessThan(0.015)
    expect(Math.max(...limits.slice(152))).toBeGreaterThan(0.04)
    expect(peak).toBeLessThan(0.32)
    for (let frame = 0; frame <= 80; frame++) {
      const t = frame / 40
      actor.animate(5 + frame / 60, 'idle', 0, 0, t < 1 ? 2.36 * t * (1 - t) : 0)
      if (frame === 20) {
        expect(actor.j.shinL.rotation.x).toBeGreaterThan(1)
        expect(actor.j.thighL.rotation.x).toBeLessThan(actor.j.thighR.rotation.x)
      }
    }
    expect(actor.model.position.y).toBeCloseTo(0, 2)
    expect(Math.abs(actor.j.shinL.rotation.x)).toBeLessThan(0.04)
  },
)
