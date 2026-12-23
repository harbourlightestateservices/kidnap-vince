import * as T from 'three'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { practice } from '../shared/festival/index.ts'
import game from '../shared/festival/tabletop.ts'
import { toMove } from '../shared/festival/tabletop-rules.ts'
import { ModelKit } from '../src/festival/kit'
import { boardView } from '../src/festival/tabletop-boards'
import { Table, type Frame } from '../src/festival/tabletop-room'
import { layout } from '../src/festival/tabletop-hud'

// Exercise the real camera, articulated hands and moving pieces. Only raster
// artwork needs a browser canvas, which the rendered suite covers separately.
beforeEach(() => {
  vi.spyOn(ModelKit.prototype, 'paint').mockImplementation(function (this: ModelKit) {
    return this.keep(new T.CanvasTexture())
  })
})
afterEach(() => vi.restoreAllMocks())

function seat(id: number, count = 1) {
  const m = practice(62, game.duration)
  for (const a of m.people) {
    a.active = a.i < count
    a.bot = false
  }
  const d = game.init(m)
  for (let i = 0; i < count; ++i) game.act(d, m, i, 'vote:' + id)
  const board = d.board!
  if (board.kind === 'Lantern Lane') board.edges.fill(-1)
  const f = { w: 390, h: 796, me: 0, time: 0, s: { players: [] }, event: { data: d } } as unknown as Frame
  const table = new Table(f)
  const view = boardView(table, d)
  const draw = (time: number) => {
    f.time = time
    table.fit(f, layout(f).area, view.size(f))
    const spots = view.update(f, -1)
    table.scene.updateMatrixWorld(true)
    return spots
  }
  const move = (k: number) => game.act(d, m, 0, toMove(d, k))
  const nearestHand = (local: T.Vector3) => {
    const aim = local.clone().applyMatrix4(table.deck.matrixWorld)
    let nearest = Infinity
    const point = new T.Vector3()
    table.scene.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh) || !obj.userData.sportsMesh) return
      const vertices = obj.geometry.attributes.position
      for (let k = 0; k < vertices.count; k++) {
        point.fromBufferAttribute(vertices, k).applyMatrix4(obj.matrixWorld)
        nearest = Math.min(nearest, point.distanceTo(aim))
      }
    })
    return nearest
  }
  return { d, f, table, draw, move, nearestHand }
}

it.each([0, 1, 2, 3])('keeps all six-player targets clear of hands and buttons at rest on board %i', (id) => {
  const { d, f, table, draw } = seat(id, 6)
  for (const [w, h] of [
    [320, 520],
    [480, 272],
    [568, 272],
    [390, 796],
    [1366, 720],
  ]) {
    Object.assign(f, { w, h, touch: w < 1000 })
    const { buttons } = layout(f)
    for (const i of id === 0 ? d.order : [0]) {
      d.turn = i
      const spots = draw(0)
      const hands: T.Object3D[] = []
      table.scene.traverseVisible((obj) => {
        if (obj.userData.sportsMesh) hands.push(obj)
      })
      const ray = new T.Raycaster()
      expect(spots.length).toBeGreaterThan(0)
      for (const { x, y, k } of spots) {
        const label = w + 'x' + h + ' target ' + k
        expect(x > 0 && x < w && y > 0 && y < h, label).toBe(true)
        expect(
          Math.abs(x - buttons.x) > buttons.w / 2 || Math.abs(y - buttons.y) > buttons.h / 2,
          label,
        ).toBe(true)
        ray.setFromCamera(new T.Vector2((2 * x) / w - 1, 1 - (2 * y) / h), table.camera)
        expect(ray.intersectObjects(hands, false).length, label).toBe(0)
      }
    }
  }
  table.dispose()
})

it.each([0, 1, 2, 3])(
  'keeps the resting arms outside the board frame and side stacks on desktop %i',
  (id) => {
    const { f, table, draw } = seat(id)
    Object.assign(f, { w: 1366, h: 720 })
    draw(0)
    const props = table.scene.children.filter((o) => o instanceof T.Group && Math.abs(o.position.x) > 3)
    const boxes = props.map((o) => new T.Box3().setFromObject(o))
    if (id !== 1) boxes.push(new T.Box3(new T.Vector3(-2.88, 0, -2.88), new T.Vector3(2.88, 0.23, 2.88)))
    const point = new T.Vector3()
    let clipped = 0
    table.scene.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh) || !obj.userData.sportsMesh) return
      const vertices = obj.geometry.attributes.position
      for (let k = 0; k < vertices.count; k++) {
        point.fromBufferAttribute(vertices, k).applyMatrix4(obj.matrixWorld)
        if (boxes.some((box) => box.containsPoint(point))) clipped++
      }
    })
    expect(clipped).toBe(0)
    table.dispose()
  },
)

it.each([0, 1, 2, 3])('keeps both resting hands visible below board %i on a tall phone', (id) => {
  const { table, draw } = seat(id)
  draw(0)
  const sides = new Set<number>()
  const sleeves = new Set<number>()
  const point = new T.Vector3()
  table.scene.traverseVisible((obj) => {
    if (!(obj instanceof T.Mesh) || !obj.userData.sportsMesh) return
    const vertices = obj.geometry.attributes.position
    for (let k = 0; k < vertices.count; k++) {
      point.fromBufferAttribute(vertices, k).applyMatrix4(obj.matrixWorld).project(table.camera)
      if (Math.abs(point.x) < 0.91 && point.y > -0.56) sides.add(Math.sign(point.x))
      if (point.y < -1) sleeves.add(Math.sign(point.x))
    }
  })
  expect(sides).toEqual(new Set([-1, 1]))
  expect(sleeves, 'Sleeves must reach below the screen').toEqual(new Set([-1, 1]))
  table.dispose()
})

it.each([
  // Coordinates in the board's own frame. The middle boat is halfway
  // through its hop, the chip has just been fed into the upright rack.
  [0, 17, 207, 0, 1.35, 1.572],
  [1, 2, 100, -0.47, 0.5, -2.59],
  [2, 4, 100, 0, 0.39, -0.813],
  [3, 5, 100, -0.66, 0.41, -0.66],
])('touches the moving piece on board %i and withdraws before the next move', (id, k, at, x, y, z) => {
  const { f, table, draw, move, nearestHand } = seat(id)
  const target = new T.Vector3(x, y, z)
  draw(0)
  const rest = nearestHand(target)
  expect(rest).toBeGreaterThan(1)
  move(k)
  draw(at)
  expect(nearestHand(target)).toBeLessThan(0.28)
  draw(600)
  expect(nearestHand(target)).toBeCloseTo(rest)
  f.reduced = true
  draw(at)
  expect(nearestHand(target)).toBeCloseTo(rest)
  table.dispose()
})

it('lets Reese reach from across the table without moving the viewer’s pieces', () => {
  const { d, table, draw, nearestHand } = seat(1)
  const target = new T.Vector3(1.41, 0.5, -2.59)
  draw(0)
  const rest = nearestHand(target)
  const b = d.board!
  if (b.kind !== 'Star Stack') throw Error()
  b.slots[28] = 6
  d.turn = 6
  d.phase = 'show'
  d.last = { i: 6, move: 4, at: 0, from: -1, points: 0, cells: [28] }
  const snapshot = structuredClone(d)
  draw(100)
  expect(nearestHand(target)).toBeLessThan(0.28)
  draw(500)
  expect(nearestHand(target)).toBeCloseTo(rest)
  expect(d).toEqual(snapshot)
  table.dispose()
})

it('draws only revealed faces even if a practice view receives the local deck', () => {
  const { f, table, draw, move } = seat(3)
  f.reduced = true
  const turned = () => table.deck.children.filter((child) => Math.abs(child.rotation.x) > 3).length
  draw(0)
  expect(turned()).toBe(0)
  move(5)
  draw(100)
  expect(turned()).toBe(1)
  table.dispose()
})
