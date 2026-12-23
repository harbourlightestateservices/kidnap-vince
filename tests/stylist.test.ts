import { expect, it } from 'vitest'
import * as T from 'three'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { actorFor, skinned } from './cast-fixture'
import { decodeStyle, encodeStyle, normalizeStyle } from '../shared/style'
import { availableStyle, shuffled } from '../src/stylist-looks'
import { FirstPersonHands, WheelHands } from '../src/first-person-hands'

const classic = '473544103210328c'
const layered = classic + '4c323'
const personal = layered + '2323423f'

it('keeps every previous wardrobe key exact when shape, motion and ink are removed', () => {
  const extras = { build: 2, fit: 3, tattoo: 2, ink: 3, expression: 4, idle: 2, walk: 3, trim: 15 }
  const defaults = { build: 0, fit: 0, tattoo: 0, ink: 0, expression: 0, idle: 0, walk: 0, trim: 0 }
  expect(decodeStyle(personal)).toMatchObject({ ...extras, jacket: 4, shoes: 12, skin: 4 })
  expect(encodeStyle({ ...decodeStyle(layered), ...extras })).toBe(personal)
  expect(encodeStyle({ ...decodeStyle(personal), ...defaults })).toBe(layered)
  for (const previous of [classic, layered]) {
    expect(decodeStyle(previous)).toMatchObject(defaults)
    expect(encodeStyle(decodeStyle(previous))).toBe(previous)
    expect(normalizeStyle(previous.padEnd(29, '0'))).toBe(previous)
  }
  expect(normalizeStyle('0'.repeat(29))).toBe('')
})

it('validates new options and rejects partial, unbounded and non-numeric style payloads in a live room', () => {
  const game = new Game(559)
  game.join('one', 'Sailor')
  game.join('two', 'Captain')
  game.input('one', { type: 'style', value: personal })
  expect(game.seat('one')?.style).toBe(personal)
  for (const value of [personal.slice(0, -1), personal + '0', layered + 'z0000000',
    layered + '0000000!', personal.toUpperCase(), { style: personal }, ['x'], '1'.repeat(2048)]) {
    game.input('two', { type: 'style', value })
    expect(game.seat('two')?.style).toBeFalsy()
  }
  game.input('two', { type: 'style', value: layered })
  game.drop('one')
  game.join('one', 'Sailor')
  game.reset()
  expect(game.seat('one')?.style).toBe(personal)
  expect(game.seat('two')?.style).toBe(layered)
  expect(encodeStyle({ fit: -1, hair: 1 })).toBe('')
  expect(encodeStyle({ walk: 1.5, ears: 3 })).toBe('')
})

it('honours the current local profile without deleting the saved design or changing a guest’s view', () => {
  const awards = encodeStyle({ jacket: 6, footwear: 6, neck: 5, hair: 13, walk: 2 })
  const parts = (count: number) => decodeStyle(availableStyle(awards, count))
  expect(parts(0)).toMatchObject({ jacket: 0, footwear: 0, neck: 0, hair: 13, walk: 2 })
  expect(parts(1)).toMatchObject({ jacket: 0, footwear: 0, neck: 5 })
  expect(parts(4)).toMatchObject({ jacket: 0, footwear: 6, neck: 5 })
  expect(availableStyle(awards, 8)).toBe(awards)
  expect(normalizeStyle(awards)).toBe(awards)
})

it('shuffles coordinated new choices without giving unearned rewards', () => {
  const high = () => 0.999
  expect(decodeStyle(shuffled(8, high))).toMatchObject({
    jacket: 6, footwear: 6, neck: 5, tattoo: 4, build: 3, fit: 3, idle: 3, walk: 3, expression: 4,
  })
  const fresh = decodeStyle(shuffled(0, high))
  expect(fresh).toMatchObject({ jacket: 5, footwear: 5, neck: 4, beard: 8, wrist: 4 })
})

function shaderFor(mesh: T.Mesh) {
  const shader = {
    uniforms: {} as Record<string, T.IUniform>,
    vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <color_fragment>',
  }
  const material = mesh.material as T.MeshStandardMaterial
  material.onBeforeCompile(shader as never, null as never)
  return shader.uniforms
}

it.each(names)('%s carries a chosen expression into portraits while keeping acting and the original mouth', async name => {
  const actor = await actorFor(name)
  const [base] = skinned(actor)
  const rest = base.geometry.getAttribute('position').array.slice()
  actor.fit([], -1, encodeStyle({ expression: 1 }))
  const face = shaderFor(base)
  actor.animate(0, 'portrait')
  expect(actor.expression!.x).toBeGreaterThan(0.006)
  actor.animate(1.75, 'caught')
  expect(actor.expression!.x).toBeLessThan(-0.004)
  actor.fit([], -1, encodeStyle({ expression: 2 }))
  actor.animate(2.25, 'idle')
  expect(face.expression.value.y).toBeLessThan(-0.003)
  actor.fit([], -1, encodeStyle({ expression: 3 }))
  actor.animate(0, 'portrait')
  expect(face.expression.value.y).toBeGreaterThan(0.004)
  expect(actor.expression!.y).toBeGreaterThan(0)
  actor.fit([])
  actor.animate(0, 'portrait')
  expect(face.expression.value.toArray()).toEqual([0, 0])
  expect(actor.expression!.toArray()).toEqual([0, 0, 0, 0])
  expect(Buffer.from(base.geometry.getAttribute('position').array.buffer).equals(Buffer.from(rest.buffer))).toBe(true)
})

it('distinct idle stances and walking rhythms leave action targets and standing height intact', async () => {
  const actor = await actorFor('Grant')
  const idle: number[] = [], footsteps: number[] = []
  const phone = new T.Vector3()
  for (let style = 0; style <= 3; style++) {
    actor.fit([], -1, encodeStyle({ idle: style, walk: style }))
    actor.animate(0, 'idle')
    idle.push(Math.round(actor.j.forearmL.rotation.x * 100))
    expect(actor.model.position.y).toBeCloseTo(0, 2)
    for (let frame = 0; frame < 40; frame++) actor.animate(1 + frame / 60, 'jog', 0, 1.7)
    footsteps.push(Math.round(actor.steps![0].travel * 1000))
    actor.animate(3, 'phone')
    const wrist = actor.j.handL.getWorldPosition(new T.Vector3())
    if (!style) phone.copy(wrist)
    expect(wrist.distanceTo(phone)).toBeLessThan(0.001)
  }
  expect(new Set(idle).size).toBe(4)
  expect(new Set(footsteps).size).toBe(4)
})

// Measure the silhouettes on either side of the waist, avoiding the arms.
function waistWidth(mesh: T.SkinnedMesh) {
  const g = mesh.geometry
  const p = g.getAttribute('position'), joints = g.getAttribute('skinIndex')
  const waist = -mesh.skeleton.boneInverses[1].elements[13]
  let radius = 0
  for (let i = 0; i < p.count; i++) {
    if (joints.getX(i) < 3 && Math.abs(p.getY(i) - waist) < 0.046) radius = Math.max(radius, Math.abs(p.getX(i)))
  }
  return radius * 2
}

it.each(names)('%s shapes the actual silhouette and both clothing layers without moving the face or grips', async name => {
  const actor = await actorFor(name)
  const [base] = skinned(actor)
  const g = base.geometry, p = g.getAttribute('position'), joints = g.getAttribute('skinIndex')
  const original = p.array.slice()
  function size(build: number, fit: number) {
    actor.fit([], 1, encodeStyle({ build, fit, jacket: 3, footwear: 2, legs: 2 }))
    const meshes = skinned(actor)
    expect(meshes).toHaveLength(2)
    return meshes.map(waistWidth)
  }
  const normal = size(0, 0), lean = size(1, 0), thick = size(3, 0), fitted = size(0, 1), loose = size(0, 3)
  for (let i = 0; i < 2; i++) {
    expect(lean[i]).toBeLessThan(normal[i] * 0.955)
    expect(thick[i]).toBeGreaterThan(normal[i] * 1.067)
    expect(loose[i] - fitted[i]).toBeGreaterThan(0.031)
  }
  let drift = 0
  for (let i = 0; i < p.count; i++) {
    if (![6, 10, 11, 14, 18, 19, 22].includes(joints.getX(i))) continue
    for (let c = 0; c < 3; c++) drift = Math.max(drift, Math.abs(p.getComponent(i, c) - original[3 * i + c]))
  }
  expect(drift).toBe(0)
  expect(size(1, 0)).toEqual(lean)
  actor.fit([])
  expect(Buffer.from(p.array.buffer).equals(Buffer.from(original.buffer))).toBe(true)
})

it('tailors the leg below the knee with a stable ankle and keeps clothing attached through a sprint', async () => {
  const actor = await actorFor('Vince')
  const [base] = skinned(actor)
  const calf = () => {
    const p = base.geometry.getAttribute('position')
    let depth = 0
    for (let i = 0; i < p.count; i++)
      if (Math.abs(p.getY(i) - 0.355) < 0.027) depth = Math.max(depth, Math.abs(p.getZ(i)))
    return depth
  }
  actor.fit([], -1, encodeStyle({ fit: 1 }))
  const slim = calf()
  actor.fit([], 2, encodeStyle({ fit: 3, build: 2, legs: 2, jacket: 5 }))
  expect(calf()).toBeGreaterThan(slim * 1.18)
  actor.animate(1, 'jog', 0, 5.6)
  actor.root.updateMatrixWorld(true)
  const point = new T.Vector3()
  for (const mesh of skinned(actor)) {
    const sphere = mesh.boundingSphere!
    let reach = 0
    for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++)
      reach = Math.max(reach, mesh.getVertexPosition(i, point).distanceTo(sphere.center))
    expect(reach).toBeLessThan(sphere.radius)
  }
})

it.each(names)('%s exposes both inked forearms under rolled sleeves and covers them for the wedding', async name => {
  const actor = await actorFor(name)
  const style = encodeStyle({ tattoo: 3, ink: 2, jacket: 1 })
  actor.fit([], 4, style)
  const [body, coat] = skinned(actor)
  const { inkCode, inkColor, printCode } = shaderFor(body)
  expect(inkCode?.value).toBe(3)
  expect(inkColor.value.getHex()).toBe(0x881f42)
  expect(printCode.value).toBe(14)
  const cloth = body.geometry.getAttribute('cloth'), joints = body.geometry.getAttribute('skinIndex')
  const pos = coat.geometry.getAttribute('position'), bones = coat.geometry.getAttribute('skinIndex')
  for (const arm of [12, 20]) {
    const wrist = -body.skeleton.boneInverses[arm + 2].elements[13]
    let ink = 0, hem = Infinity
    for (let i = 0; i < cloth.count; i++) if (joints.getX(i) === arm + 1 && cloth.getZ(i) < 0) ink++
    for (let i = 0; i < pos.count; i++)
      if (bones.getX(i) === arm || bones.getX(i) === arm + 1) hem = Math.min(hem, pos.getY(i))
    expect(ink).toBeGreaterThan(220)
    expect(hem - wrist).toBeGreaterThan(0.166)
    expect(hem - wrist).toBeLessThan(0.255)
  }
  actor.fit([], 4, style, true)
  expect(inkCode.value).toBe(0)
  actor.fit([], 4, style)
  expect(inkCode.value).toBe(3)
  actor.fit([])
  expect(inkCode.value).toBe(0)
})

it('dresses the walking and driver cameras without extra draws, duplicated palms or leaking a previous look', () => {
  const camera = new T.PerspectiveCamera()
  const hands = new FirstPersonHands(camera), driver = new WheelHands(camera)
  const wheel = new T.Group()
  const band = (root: T.Object3D) => root.getObjectByName('Player wristband') as T.Mesh
  const forearm = (root: T.Object3D) => root.getObjectByName('Player forearm') as T.Mesh
  function style(code: string) {
    hands.fit(0, code)
    driver.update(wheel, 0, 0, code, [])
  }
  const meshes = () => {
    const result: T.Mesh[] = []
    camera.traverse(o => { if (o instanceof T.Mesh) result.push(o) })
    return result
  }
  style('')
  const original = band(camera).geometry
  const count = meshes().length
  style(encodeStyle({ wrist: 4, tattoo: 2, ink: 1, metal: 3 }))
  expect(meshes()).toHaveLength(count)
  expect(band(camera).geometry === original).toBe(false)
  expect(band(camera).geometry === band(driver.root).geometry).toBe(true)
  for (const root of [camera, driver.root]) {
    const { inkCode, inkColor } = shaderFor(forearm(root))
    expect(inkCode.value).toBe(2)
    expect(inkColor.value.getHex()).toBe(0x066463)
  }
  style('')
  expect(meshes()).toHaveLength(count)
  expect(band(camera).geometry === original).toBe(true)
  for (const root of [camera, driver.root]) expect(shaderFor(forearm(root)).inkCode.value).toBe(0)
})

it.each(names)('%s batches new hair, facial hair, lenses and earrings without hiding the original face', async name => {
  const actor = await actorFor(name)
  const getHead = (parts: Parameters<typeof encodeStyle>[0]) => {
    actor.fit([], -1, encodeStyle(parts))
    const pieces = actor.extras.filter(p => p.parent === actor.j.head)
    expect(pieces).toHaveLength(1)
    expect(pieces[0].children).toHaveLength(1)
    const shape = (pieces[0].children[0] as T.Mesh).geometry
    const pos = shape.getAttribute('position')
    expect(pos.count).toBeLessThan(11500)
    expect(pos.array.every(Number.isFinite)).toBe(true)
    shape.computeBoundingBox()
    return shape.boundingBox!
  }
  const crown = getHead({ cut: 2, hat: 1 })
  expect(getHead({ cut: 6, hat: 1 }).max.z).toBeGreaterThan(crown.max.z + 4)
  expect(getHead({ cut: 7, hat: 1 }).max.y).toBeGreaterThan(crown.max.y + 32)
  expect(getHead({ cut: 8, hat: 1 }).min.y).toBeLessThan(crown.min.y - 18)
  const handlebars = getHead({ beard: 6 })
  expect(handlebars.max.x).toBeGreaterThan(49)
  expect(handlebars.min.y).toBeGreaterThan(89)
  expect(getHead({ beard: 7 }).max.z).toBeLessThan(127)
  expect(getHead({ beard: 8 }).min.y).toBeLessThan(21)
  expect(getHead({ ears: 4 }).min.y).toBeLessThan(100)
  expect(getHead({ glasses: 6 }).max.y).toBeGreaterThan(193)
  expect(getHead({ hat: 9 }).max.z).toBeGreaterThan(155)
  getHead({ cut: 8, beard: 6, glasses: 6, ears: 4, hat: 1 })
  actor.fit([])
  expect(actor.extras).toHaveLength(0)
})

it('distinguishes rain gear, the stage jacket, chain and earned wheel without extra models', async () => {
  const actor = await actorFor('Dominic')
  function gear(jacket: number, neck = 0) {
    actor.fit([], 0, encodeStyle({ jacket, neck, jacketColor: 7, trim: 16 }))
    expect(skinned(actor)).toHaveLength(2)
    const g = skinned(actor)[1].geometry, p = g.getAttribute('position')
    expect(p.array.every(Number.isFinite)).toBe(true)
    let low = Infinity, rear = 0, contrast = 0
    const c = new T.Color()
    for (let i = 0; i < p.count; i++) {
      low = Math.min(low, p.getY(i))
      rear = Math.min(rear, p.getZ(i))
      if (c.fromBufferAttribute(g.getAttribute('color') as T.BufferAttribute, i).getHex() === 0xf47169) contrast++
    }
    return { count: p.count, low, rear, contrast }
  }
  const pilot = gear(1), rain = gear(5), show = gear(6)
  expect(rain.low).toBeLessThan(pilot.low - 0.042)
  expect(rain.rear).toBeLessThan(pilot.rear - 0.025)
  expect(show.contrast).toBeGreaterThan(120)
  expect(Math.abs(show.count - rain.count)).toBeGreaterThan(100)
  const bare = gear(0)
  expect(gear(0, 4).count).toBeGreaterThan(bare.count + 300)
  expect(gear(0, 5).count).toBeGreaterThan(bare.count + 300)
})

it('keeps contrasting custom shirt trim out of a crew vote', async () => {
  const actor = await actorFor('Brody')
  const personal = encodeStyle({ shirt: 4, print: 6, trim: 13, legs: 1 })
  actor.fit([], -1, personal)
  const shader = shaderFor(skinned(actor)[0])
  expect(shader.printTrim.value.getHex()).toBe(0x76dec3)
  actor.fit([], 1, personal)
  expect(shader.printTrim.value.getHex()).toBe(0xfff6da)
  expect(shader.trackTrim.value.getHex()).toBe(0x76dec3)
})

it('keeps a fully accessorized player within the existing wardrobe and accessory budgets', async () => {
  const actor = await actorFor('Brandon')
  const busy = {
    jacket: 6, neck: 4, legs: 2, build: 3, fit: 3, cut: 8, beard: 8, glasses: 6,
    wrist: 4, tattoo: 2, ears: 4, metal: 5,
  }
  for (const footwear of [2, 4, 5, 6]) {
    actor.fit([], -1, encodeStyle({ ...busy, footwear }))
    const parts: T.Mesh[] = []
    actor.root.traverse(o => { if (o instanceof T.Mesh) parts.push(o) })
    expect(parts).toHaveLength(4) // Body, head details, jewellery and one skinned garment
    const garment = parts.find(m => m.name === 'Wardrobe')!.geometry
    expect(garment.getAttribute('position').count).toBeLessThan(12500)
    const beads = parts.find(m => m.name === 'Player wristband')!.geometry
    expect(beads.index!.count / 3).toBeLessThan(1500)
  }
  actor.fit([])
  expect(actor.extras).toHaveLength(0)
})

it.each(names)('%s keeps distinct low, formal and two-tone shoes planted on a moving foot', async name => {
  const actor = await actorFor(name)
  const point = new T.Vector3(), kinds = new Set<number>()
  for (const footwear of [4, 5, 6]) {
    actor.fit([], -1, encodeStyle({ footwear, shoes: 3, trim: 2, walk: footwear - 3 }))
    const shoes = skinned(actor)[1]
    const p = shoes.geometry.getAttribute('position')
    kinds.add(p.count)
    const sole = Array.from({ length: p.count }, (_, i) => i).filter(i => p.getY(i) < 0.029)
    expect(sole.length).toBeGreaterThan(80)
    let min = Infinity, max = -Infinity
    for (let frame = 0; frame < 71; frame++) {
      actor.animate(1 + frame / 60, 'jog', 0, 1.7)
      actor.root.updateMatrixWorld(true)
      let floor = Infinity
      for (const index of sole) floor = Math.min(floor, shoes.getVertexPosition(index, point).applyMatrix4(shoes.matrixWorld).y)
      min = Math.min(min, floor)
      max = Math.max(max, floor)
    }
    expect(min).toBeGreaterThan(-0.009)
    expect(max).toBeLessThan(0.015)
  }
  expect(kinds.size).toBe(3)
})
