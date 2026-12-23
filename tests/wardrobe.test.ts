import * as T from 'three'
import { expect, it, vi } from 'vitest'
import { names } from '../shared/data'
import { decodeStyle, encodeStyle, normalizeStyle } from '../shared/style'
import { Game } from '../server/game'
import { actorFor, skinned } from './cast-fixture'

const classic = '473544103210328c'
const layered = classic + '4c323'

function bytes(attribute: T.BufferAttribute | T.InterleavedBufferAttribute) {
  const values = attribute.array
  return Buffer.from(values.buffer, values.byteOffset, values.byteLength)
}

it('reads existing sixteen-digit presets and keeps their exact save keys when new choices are removed', () => {
  expect(decodeStyle(classic)).toMatchObject({
    skin: 4,
    eyes: 7,
    hat: 1,
    shirt: 3,
    print: 2,
    pants: 8,
    shoes: 12,
    jacket: 0,
    jacketColor: 0,
    legs: 0,
    footwear: 0,
    neck: 0,
  })
  expect(encodeStyle(decodeStyle(classic))).toBe(classic)
  expect(
    encodeStyle({ ...decodeStyle(classic), jacket: 4, jacketColor: 12, legs: 3, footwear: 2, neck: 3 }),
  ).toBe(layered)
  expect(decodeStyle(layered)).toMatchObject({ jacket: 4, jacketColor: 12, legs: 3, footwear: 2, neck: 3 })
  expect(
    encodeStyle({ ...decodeStyle(layered), jacket: 0, jacketColor: 0, legs: 0, footwear: 0, neck: 0 }),
  ).toBe(classic)
})

it('keeps only complete, bounded new looks and rejects an invalid index even when it overflows a digit', () => {
  expect(normalizeStyle(layered)).toBe(layered)
  expect(normalizeStyle(classic + '00000')).toBe(classic)
  for (const code of [
    classic + '101',
    classic + 'x1100',
    classic + '1100z',
    classic + '10-01',
    layered + '0',
  ]) {
    expect(normalizeStyle(code)).toBe('')
  }
  expect(encodeStyle({ skin: 36 ** 5 })).toBe('')
  expect(encodeStyle({ neck: 1.5 })).toBe('')
  expect(encodeStyle({ jacket: -1 })).toBe('')
})

it('keeps six distinct legacy and extended looks through a room reset and guest reconnect', () => {
  const game = new Game(487)
  const codes = [classic, layered, classic + '11001', classic + '21122', classic + '38110', classic + '40201']
  const seats = codes.map((style, i) => {
    const key = 'wardrobe-' + i
    game.join(key, 'Mate ' + i)
    game.input(key, { type: 'style', value: style })
    return key
  })
  const looks = () => seats.map((key) => game.seat(key)?.style)
  expect(looks()).toEqual(codes)
  game.drop(seats[2])
  game.join(seats[2], 'Mate 2')
  expect(looks()).toEqual(codes)
  game.reset()
  expect(looks()).toEqual(codes)
})

it.each(names)('%s keeps one fitted layer through motion and frees it on switching back', async (name) => {
  const actor = await actorFor(name)
  const [base] = skinned(actor)
  const original = Buffer.from(bytes(base.geometry.getAttribute('position')))
  const point = new T.Vector3()
  for (const jacket of [1, 2, 3, 4]) {
    const style = encodeStyle({ jacket, jacketColor: 7, legs: 2, footwear: 1, neck: 1 })
    actor.fit([], -1, style)
    expect(skinned(actor)).toHaveLength(2)
    const garment = skinned(actor).find((o) => o !== base)!
    expect(garment.skeleton).toBe(base.skeleton)
    const geometry = garment.geometry
    expect(geometry.getAttribute('position').count).toBeLessThan(12500)
    const weights = geometry.getAttribute('skinWeight')
    let weightError = 0
    actor.animate(2, 'jog', 0, 5.6)
    actor.root.updateMatrixWorld(true)
    const box = new T.Box3()
    for (let i = 0; i < weights.count; i++) {
      const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i)
      weightError = Math.max(weightError, Math.abs(1 - sum))
      box.expandByPoint(garment.getVertexPosition(i, point).applyMatrix4(garment.matrixWorld))
    }
    expect(weightError, 'worst vertex weight error').toBeLessThan(0.000005)
    expect(box.min.y).toBeGreaterThan(-0.025)
    expect(box.min.y).toBeLessThan(0.24)
    expect(box.max.y).toBeGreaterThan(1.34)
    expect(box.max.y).toBeLessThan(actor.height)
    expect(box.max.x - box.min.x).toBeGreaterThan(0.42)
    const dispose = vi.fn()
    geometry.addEventListener('dispose', dispose)
    actor.fit([], -1, style)
    expect(dispose).not.toHaveBeenCalled()
    actor.fit([], 0, style)
    expect(dispose).toHaveBeenCalledOnce()
    expect(skinned(actor)).toHaveLength(2)
    actor.fit([], -1, classic)
    expect(skinned(actor)).toHaveLength(1)
  }
  expect(bytes(base.geometry.getAttribute('position')).equals(original), 'changed the original sculpt').toBe(
    true,
  )
})

it.each(names)('%s rolls over the toes of the selected shoe without burying the sole', async (name) => {
  const actor = await actorFor(name)
  const point = new T.Vector3()
  for (const footwear of [1, 2, 3]) {
    actor.fit([], -1, encodeStyle({ footwear }))
    const shoe = skinned(actor).find((o) => o.name === 'Wardrobe')!
    const position = shoe.geometry.getAttribute('position')
    const bottom = Array.from({ length: position.count }, (_, i) => i).filter((i) => position.getY(i) < 0.029)
    let low = Infinity,
      high = -Infinity
    for (let i = 0; i < 96; i++) {
      actor.animate(1 + i / 60, 'jog', 0, i < 50 ? 1.7 : 5.6)
      actor.root.updateMatrixWorld(true)
      let floor = Infinity
      for (const index of bottom)
        floor = Math.min(floor, shoe.getVertexPosition(index, point).applyMatrix4(shoe.matrixWorld).y)
      low = Math.min(low, floor)
      if (i < 50) high = Math.max(high, floor)
    }
    expect(low).toBeGreaterThan(-0.009)
    expect(high).toBeLessThan(0.015)
  }
})

it('borrows the neck and shoe slots for prizes, then restores the saved pieces', async () => {
  const actor = await actorFor('Grant')
  const look = encodeStyle({ neck: 3, footwear: 3 })
  actor.fit([], -1, look)
  expect(skinned(actor)).toHaveLength(2)
  actor.fit([13, 21], -1, look)
  expect(actor.extras.filter((o) => o.userData.id === 21)).toHaveLength(2)
  expect(actor.extras.some((o) => o.userData.id === 13)).toBe(true)
  expect(skinned(actor)).toHaveLength(1)
  actor.fit([], -1, look)
  expect(skinned(actor)).toHaveLength(2)
})

it('fills both underarms with the crew shirt when a padded vest is worn for a wave', async () => {
  const actor = await actorFor('Vince')
  const codes: number[] = []
  for (const outfit of [-1, 1, 3]) {
    actor.fit([], outfit, encodeStyle({ shirt: 2, jacket: 2 }))
    actor.animate(2, 'wave')
    const g = skinned(actor).find((m) => m.name === 'Wardrobe')!.geometry
    const joint = g.getAttribute('skinIndex')
    for (const arm of [12, 20]) {
      const underarm = Array.from({ length: joint.count }, (_, k) => k).filter((k) => joint.getX(k) === arm)
      expect(underarm.length).toBeGreaterThan(64)
      if (arm === 12)
        codes.push(
          new T.Color()
            .fromBufferAttribute(g.getAttribute('color') as T.BufferAttribute, underarm[0])
            .getHex(),
        )
    }
  }
  expect(new Set(codes).size).toBe(3)
})

it.each(names)(
  '%s has a continuous fitted team sleeve with an open wrist, including when seated',
  async (name) => {
    const actor = await actorFor(name)
    actor.fit([], 0)
    actor.animate(1, 'sit')
    const [base] = skinned(actor)
    const uniform = skinned(actor).find((m) => m.name === 'Wardrobe')
    expect(uniform).toBeDefined()
    const geometry = uniform!.geometry
    expect(geometry.getAttribute('position').count).toBeLessThan(2600)
    for (const side of [12, 20]) {
      const y = -base.skeleton.boneInverses[side].elements[13]
      const heights: number[] = []
      for (let i = 0; i < geometry.getAttribute('position').count; i++) {
        if (geometry.getAttribute('skinIndex').getX(i) === side)
          heights.push(geometry.getAttribute('position').getY(i))
      }
      expect(Math.min(...heights)).toBeLessThan(y - 0.156)
      expect(Math.min(...heights)).toBeGreaterThan(y - 0.264)
      expect(Math.max(...heights)).toBeGreaterThan(y + 0.018)
    }
    actor.fit([], -1)
    expect(skinned(actor)).toHaveLength(1)
  },
)

it.each(names)('%s changes into a full wedding tux, then gets the saved outfit back', async (name) => {
  const a = await actorFor(name)
  const style = encodeStyle({
    jacket: 2,
    jacketColor: 10,
    legs: 2,
    pants: 10,
    shoes: 10,
    footwear: 2,
    neck: 3,
    glasses: 3,
    hat: 8,
  })
  a.fit([], 1, style)
  const base = skinned(a).find((m) => m.name !== 'Wardrobe')!
  const previous = Buffer.from(bytes(base.geometry.getAttribute('color')))
  const personal = a.look
  a.fit([], 1, style, true)
  expect(a.look).not.toBe(personal)
  const tux = skinned(a).find((m) => m.name === 'Wardrobe')!
  const g = tux.geometry,
    joint = g.getAttribute('skinIndex'),
    pos = g.getAttribute('position')
  expect(pos.count).toBeLessThan(7800)
  for (const arm of [13, 21]) {
    const wrist = -base.skeleton.boneInverses[arm + 1].elements[13]
    let cuff = 0
    for (let i = 0; i < pos.count; i++) if (joint.getX(i) === arm && pos.getY(i) < wrist + 0.084) cuff++
    expect(cuff, 'long tuxedo sleeve').toBeGreaterThan(50)
  }
  const p = base.geometry.getAttribute('position'),
    colors = base.geometry.getAttribute('color')
  let dark = 0,
    total = 0
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0.74 || p.getY(i) < 0.024) continue
    total++
    if (colors.getX(i) < 0.09 && colors.getY(i) < 0.09 && colors.getZ(i) < 0.09) dark++
  }
  expect(dark / total, 'trousers and shoes').toBeGreaterThan(0.97)
  a.fit([], 1, style, true)
  expect(skinned(a).find((m) => m.name === 'Wardrobe')).toBe(tux)
  a.fit([], 1, style)
  expect(a.look).toBe(personal)
  expect(bytes(base.geometry.getAttribute('color')).equals(previous), 'failed to restore saved colours').toBe(
    true,
  )
})

it.each(names)('%s wears a tied bathrobe belt fitted to the waist in the podium shot', async (name) => {
  const actor = await actorFor(name)
  actor.fit([], 2)
  actor.animate(1, 'idle')
  actor.celebrate(1, 0, false)
  const uniform = skinned(actor).find((o) => o.name === 'Wardrobe')!
  const waist = -uniform.skeleton.boneInverses[1].elements[13]
  const g = uniform.geometry
  const pos = g.getAttribute('position'),
    joint = g.getAttribute('skinIndex')
  const belt = new T.Box3()
  let points = 0
  for (let i = 0; i < pos.count; i++) {
    if (joint.getX(i) > 2) continue
    belt.expandByPoint(new T.Vector3().fromBufferAttribute(pos, i))
    points++
  }
  expect(points, 'skinned belt').toBeGreaterThan(140)
  expect(pos.count).toBeLessThan(2000)
  expect(belt.max.y - waist).toBeLessThan(0.055)
  expect(waist - belt.min.y, 'tie ends').toBeGreaterThan(0.119)
  const widths: Record<string, number> = {
    Brandon: 0.174,
    Dominic: 0.178,
    Brody: 0.238,
    Cameron: 0.207,
    Grant: 0.203,
    Vince: 0.176,
  }
  const width = widths[name]
  expect(belt.max.x).toBeGreaterThan(width)
  expect(belt.max.x - width).toBeLessThan(0.025)
  for (const part of actor.extras)
    part.traverse((m) => {
      if (m instanceof T.Mesh) expect(m).toBeInstanceOf(T.SkinnedMesh)
    })
})

it.each(names)(
  'keeps the hockey number on %s’s shirt through a bend instead of using a rigid badge',
  async (name) => {
    const actor = await actorFor(name)
    actor.fit([], 4)
    actor.animate(1, 'jog', 0, 4)
    const loose: T.Object3D[] = []
    actor.extras.forEach((part) =>
      part.traverse((m) => {
        if (m instanceof T.Mesh && !(m instanceof T.SkinnedMesh)) loose.push(m)
      }),
    )
    expect(loose.length).toBe(0)
    const { material } = skinned(actor)[0]
    const shader = {
      uniforms: {},
      vertexShader: '#include <begin_vertex>',
      fragmentShader: '#include <color_fragment>',
    }
    const mat = material as T.MeshStandardMaterial
    mat.onBeforeCompile(shader as Parameters<typeof mat.onBeforeCompile>[0], {} as T.WebGLRenderer)
    expect(shader.uniforms).toMatchObject({
      printCode: { value: 14 },
      shirtNumber: { value: names.indexOf(name) + 1 },
    })
  },
)
