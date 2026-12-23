import * as T from 'three'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buildBlock } from '../src/stops'
import { venueSet } from '../src/venueArt'
import { ModelKit } from '../src/festival/kit'
import { animateDisplay } from '../src/venue-rooms'
import { GuestRoom } from '../src/interior'
import { stockAt } from '../shared/commerce'
import { stopX } from '../shared/road'
import { targetZ } from '../shared/activities'

beforeEach(() => {
  const paint = new Proxy<Record<string, unknown>>(
    {
      createImageData(w: number, h: number) {
        return { data: new Uint8ClampedArray(w * h * 4) }
      },
      createLinearGradient() {
        return { addColorStop() {} }
      },
      createRadialGradient() {
        return { addColorStop() {} }
      },
      measureText(text: string) {
        return { width: text.length * 14 }
      },
    },
    { get: (target, key: string) => target[key] ?? (() => {}) },
  )
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => paint }) })
})
afterEach(() => vi.unstubAllGlobals())

it.each([1, 3, 4, 5, 7, 8])(
  'keeps the counter or target sightlines and a compact overhead batch at stop %i',
  (k) => {
    const scene = new T.Scene(),
      { root, targets, bulls } = buildBlock(scene, k, k)
    scene.updateMatrixWorld(true)
    const fan = root.getObjectByName('ceiling-fan-' + k)
    expect(fan).toBeDefined()
    expect(new T.Box3().setFromObject(fan!).min.y).toBeGreaterThan(3.45)
    expect(fan!.children).toHaveLength(1)
    let draws = 0,
      vertices = 0
    root.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return
      draws++
      if (o.geometry.attributes.position.count > 9000) expect(o.geometry.index).not.toBeNull()
      vertices += o.geometry.attributes.position.count
    })
    expect(draws).toBeLessThanOrEqual(k === 4 ? 28 : 18)
    expect(vertices).toBeLessThan(k === 8 ? 91000 : 51500)
    const ray = new T.Raycaster()
    ray.camera = new T.PerspectiveCamera()
    const blocked = (x: number, z: number, end: number, y: number) => {
      ray.camera.position.set(stopX(k) + x, y, z)
      ray.camera.rotation.y = Math.PI
      ray.camera.updateMatrixWorld()
      ray.set(new T.Vector3(stopX(k) + x, y, z), new T.Vector3(0, 0, 1))
      ray.far = end - z - 0.09
      return ray.intersectObject(root, true)
    }
    if (k === 4) {
      expect(targets).toHaveLength(6)
      for (const o of targets)
        for (const y of [0.65, 1.65, 2.5])
          expect(blocked(o.position.x, -16.22, targetZ - 0.16, y).length).toBe(0)
    } else if (k === 8) {
      expect(bulls).toHaveLength(6)
      for (const x of [-4, 0, 4]) expect(blocked(x, -22, -18.67, 1.58).length).toBe(0)
    } else {
      for (const x of [-0.5, 0, 0.5]) expect(blocked(x, -23, -17, 1.58).length).toBe(0)
    }
  },
)

it.each([2, 9])('keeps arena gameplay and quiet rooms free of moving ceiling equipment at %i', (k) => {
  const { root } = buildBlock(new T.Scene(), k, k)
  expect(root.getObjectByName('ceiling-fan-' + k)).toBeUndefined()
})

it.each([1, 2, 3, 4, 5, 6, 7, 8])(
  'keeps the lit road sign legible and the entry lane clear at stop %i',
  (k) => {
    const { root } = buildBlock(new T.Scene(), k, k)
    root.updateMatrixWorld(true)
    const marker = root.getObjectByName('marquee-' + k)
    expect(marker).toBeDefined()
    let emitters = 0
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const mask = o.geometry.getAttribute('bulb')
      if (!mask) return
      expect(mask.array.byteLength).toBe(o.geometry.attributes.position.count)
      for (const light of mask.array) if (light) ++emitters
    })
    expect(emitters).toBeGreaterThan(12)
    const camera = new T.PerspectiveCamera()
    camera.position.set(stopX(k), 1.62, -37.37)
    camera.rotation.y = Math.PI
    camera.updateMatrixWorld(true)
    const ray = new T.Raycaster()
    ray.camera = camera
    for (const dx of [-0.3, 0, 0.3]) {
      const mark = marker!.getWorldPosition(new T.Vector3())
      mark.x += dx * (k === 6 ? 6.3 : 8.69)
      ray.set(camera.position, mark.sub(camera.position).normalize())
      expect(ray.intersectObject(root, true)[0]?.object === marker).toBe(true)
    }
    ray.far = 14.4
    for (const x of [-2, 0, 2]) {
      ray.set(camera.position.clone().add(new T.Vector3(x, 0, 0)), new T.Vector3(0, 0, 1))
      expect(ray.intersectObject(root, true).length).toBe(0)
    }
  },
)

it.each([
  1, 3, 5, 7, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 47, 48, 49, 50, 51, 52,
  53, 55, 61, 62, 63, 67,
])('has one animated display, a clear desk and a bounded room budget for venue %i', (id) => {
  const kit = new ModelKit()
  const root = venueSet(kit, new T.Scene(), id)
  root.updateMatrixWorld(true)
  const moving = root.getObjectByName('room-motion')
  expect(moving).toBeDefined()
  expect(moving!.children.length).toBe(1)
  const still = moving!.quaternion.clone()
  animateDisplay(moving, 2474)
  expect(moving!.quaternion.angleTo(still)).toBeGreaterThan(0.001)
  animateDisplay(moving, 0)
  expect(moving!.quaternion.angleTo(still)).toBeLessThan(0.00001)
  let count = 0,
    triangles = 0
  root.traverseVisible((o) => {
    if (!(o instanceof T.Mesh)) return
    count++
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
  })
  expect(count).toBeLessThanOrEqual(16)
  expect(triangles).toBeLessThan(56000)
  const ray = new T.Raycaster(new T.Vector3(0, 1.55, 4.48), new T.Vector3(0, 0, -1), 0.01, 7.25)
  expect(ray.intersectObject(root, true)).toHaveLength(0)
  const panel = root.getObjectByName('venue-name') as T.Mesh<T.PlaneGeometry>
  expect(panel).toBeDefined()
  const camera = new T.PerspectiveCamera(82, 390 / 844, 0.043, 65)
  camera.position.set(0, 1.615, 0.95)
  camera.rotation.set(-0.05, 0, 0, 'YXZ')
  camera.updateMatrixWorld()
  const edge = panel.geometry.parameters.width * 0.453
  for (const x of [-edge, 0, edge]) {
    const point = panel.position.clone()
    point.x += x
    const projected = point.clone().project(camera)
    expect(Math.abs(projected.x)).toBeLessThan(1)
    expect(projected.y).toBeLessThan(0.54)
    const from = ray.ray.origin
    ray.set(from, point.sub(from).normalize())
    ray.far = 13
    expect(ray.intersectObject(root, true)[0]?.object === panel, 'clear view of venue sign').toBe(true)
  }
  const mesh = moving!.children[0] as T.Mesh
  const remove = vi.fn()
  mesh.geometry.addEventListener('dispose', remove)
  kit.dispose()
  expect(remove).toHaveBeenCalledOnce()
  expect(kit.owned.size).toBe(0)
})

it.each([10, 11, 12, 13, 14, 15, 51, 52, 63])(
  'leaves active contest cameras free of guest-room motion at %i',
  (k) => {
    const kit = new ModelKit()
    const g = venueSet(kit, new T.Scene(), k, true)
    expect(g.getObjectByName('room-motion')).toBeUndefined()
    kit.dispose()
  },
)

it('shares a single view texture and responds to returning to the exit without moving the interaction point', () => {
  const room = new GuestRoom(23)
  const windows = room.scene.getObjectByName('window-bank') as T.InstancedMesh
  expect(windows).toBeInstanceOf(T.InstancedMesh)
  expect(windows.count).toBe(5)
  const street = new T.Matrix4()
  windows.getMatrixAt(4, street)
  expect(street.elements[14]).toBeGreaterThan(10)
  expect(Math.abs(street.elements[0] / street.elements[5])).toBeCloseTo(768 / 366, 1)
  const doors = ['left', 'right'].map((side) => room.scene.getObjectByName('door-' + side)!)
  const initial = doors.map((door) => door.position.x)
  const env = room.environment!
  env.update(0, 5.15, 1, 0, 1000, false)
  room.scene.updateMatrixWorld(true)
  for (const x of [-0.24, 0, 0.24]) {
    const ray = new T.Raycaster(new T.Vector3(0.14, 1.61, 5.15), new T.Vector3(x, 0, 1).normalize(), 0.03, 10)
    const first = ray.intersectObject(room.scene, true)[0]
    expect(first.object === windows).toBe(true)
    expect(first.distance).toBeGreaterThan(4)
    ray.ray.direction.y = -0.612
    ray.ray.direction.normalize()
    const ground = ray.intersectObject(room.scene, true)[0]
    expect(ground.point.y).toBeLessThan(0.15)
  }
  expect(windows.userData.light.value.x).toBeGreaterThan(0.97)
  for (let j = 0; j < 2; j++) expect(Math.abs(doors[j].position.x) - Math.abs(initial[j])).toBeGreaterThan(1)
  env.update(-2.44, 3.13, 0, 0, 1500, false)
  expect(windows.userData.light.value.x).toBe(0)
  expect(doors.map((door) => door.position.x)).toEqual(initial)
  env.update(0.02, 5.116, 0.33, 3, 2000, true)
  const stationary = doors.map((door) => door.position.x)
  expect(stationary[1] - stationary[0]).toBeGreaterThan(4)
  env.update(0.02, 1.3, 0.33, 3, 3000, true)
  expect(doors.map((door) => door.position.x)).toEqual(stationary)
  expect(windows.userData.light.value.z).toBeGreaterThan(0.4)
  expect(windows.userData.light.value.w).toBe(0)
  const dispose = vi.fn()
  windows.addEventListener('dispose', dispose)
  room.dispose()
  expect(dispose).toHaveBeenCalledOnce()
})

it.each([22, 23, 28, 29, 34, 35])('uses the actual store inventory on the price boards at %i', (id) => {
  const room = new GuestRoom(id)
  const stock = stockAt(id)
  const labels = room.scene.getObjectsByProperty('name', 'price-board')
  expect(labels).toHaveLength(2)
  expect(labels[0].userData.product).not.toBe(labels[1].userData.product)
  const camera = room.camera
  camera.aspect = 390 / 844
  camera.fov = 82
  camera.position.set(0, 1.615, 0.95)
  camera.rotation.set(-0.05, 0, 0, 'YXZ')
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  room.scene.updateMatrixWorld(true)
  for (const m of labels) {
    const item = stock.find((q) => q.key === m.userData.product)
    expect(item).toBeDefined()
    expect(m.userData.price).toBe(item!.price)
    expect(m).toBeInstanceOf(T.InstancedMesh)
    const tag = new T.Matrix4()
    ;(m as T.InstancedMesh).getMatrixAt(1, tag)
    for (const dx of [-0.46, 0.46]) {
      const point = new T.Vector3(dx, 0, 0).applyMatrix4(tag)
      expect(Math.abs(point.clone().project(camera).x)).toBeLessThan(0.91)
      const ray = new T.Raycaster(camera.position, point.sub(camera.position).normalize(), 0.01, 6.2)
      ray.camera = camera
      expect(ray.intersectObject(room.scene, true)[0]?.object === m).toBe(true)
    }
  }
  const focus = id % 6 === 4 ? 33 : 30
  expect(labels.map((m) => m.userData.product)).toEqual(['p32', 'p' + focus])
  room.dispose()
})

it('uses one transparent pass per flat pane when the ice cream shop enters the chase mirror',()=>{
  const {root} = buildBlock(new T.Scene(),5,5)
  let panes=0
  root.traverse((o)=>{
    if(!(o instanceof T.Mesh&&o.geometry instanceof T.PlaneGeometry))return
    const m=o.material
    if(!(m instanceof T.MeshBasicMaterial&&m.transparent&&m.side===T.DoubleSide))return
    expect(m.forceSinglePass).toBe(true)
    panes++
  })
  expect(panes).toBeGreaterThanOrEqual(2)
})
