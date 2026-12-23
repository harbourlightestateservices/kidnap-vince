import * as T from 'three'
import { batch, box, group, ring, tube } from './art'
import { plate } from './town'
import { blasterStations, floors, padRadius } from '../shared/signal'
import { pi } from '../shared/sim'

const shell = 0x19203d, mint = 0x69ffdd, amber = 0xffbc43
function partition() {
  const body = new T.Group()
  box(body, 0x172239, 0, 1.325, 0, 2.72, 2.35, 1.4)
  for (const side of [-1, 1]) {
    const ink = side > 0 ? mint : 0xff7ac5
    box(body, 0x263751, 0, 1.23, 0.699 * side, 2.29, 1.82, 0.015)
    for (let i = -3; i <= 3; i++) {
      box(body, i % 2 ? 0x466881 : 0x384f6d, i * 0.256, 1.27, 0.71 * side,
        0.131, 1.17, 0.012).rotation.z = -0.385 * side
    }
    for (const f of [-1, 1]) {
      box(body, ink, 1.193 * f, 1.34, 0.701 * side, 0.055, 2.08, 0.02)
      box(body, ink, 1.36 * side, 1.34, 0.532 * f, 0.017, 2.04, 0.069)
    }
    box(body, ink, 0, 2.276, 0.704 * side, 2.371, 0.083, 0.018)
  }
  box(body, 0xf0fcff, 0, 2.47, 0, 2.726, 0.055, 1.407)
  batch(body)
  return body
}

// No additional timers. The same floor number positions the rendered
// barricades, foot collision, tag rays, nameplates and rival patrol paths.
export function signalFloor(parent: T.Group) {
  const root = group(parent)
  root.visible = false
  const gates = group(root), pads = group(root)
  const sample = partition()
  for (let i = 0; i < 4; i++) gates.add(i ? sample.clone() : sample)
  const marks = group(pads), signs = group(pads)
  for (const { x, z, mode } of blasterStations) {
    const color = mode === 'rapid' ? amber : mint
    tube(marks, shell, x, 0.173, z, padRadius, 0.036)
    for (const r of [0.83, padRadius - 0.055])
      ring(marks, color, x, 0.196, z, r, 0.036).rotation.x = pi / 2
    if (mode === 'rapid') {
      for (const d of [-1, 1])
        for (let j = -1; j <= 1; j++)
          box(marks, color, x + d * 0.211, 0.211, z + j * 0.262, 0.511, 0.022, 0.116).rotation.y = d * 0.535
    } else {
      ring(marks, color, x, 0.211, z, 0.386, 0.057).rotation.x = pi / 2
      tube(marks, color, x, 0.211, z, 0.102, 0.029)
      for (const d of [-1, 1]) {
        box(marks, color, x + d * 0.482, 0.211, z, 0.336, 0.022, 0.085)
        box(marks, color, x, 0.211, z + d * 0.482, 0.085, 0.022, 0.336)
      }
    }
    if (typeof document !== 'undefined')
      plate(signs, mode.toUpperCase(), x, 0.71, z, 1.372, 0.4, 0, '#11213a',
        mode === 'rapid' ? '#ffcb51' : '#69ffdd', 128)
  }
  batch(marks)
  const lines = marks.children[0] as T.Mesh<T.BufferGeometry, T.Material>
  lines.material.dispose()
  lines.material = new T.MeshBasicMaterial({ vertexColors: true })
  let previous = -1
  return (plan: number | undefined, live: boolean, look = 0) => {
    const floor = floors[plan ?? -1]
    root.visible = !!floor
    if (!floor) return
    pads.visible = live
    if (live) for (const sign of signs.children) sign.rotation.y = look
    if (plan === previous) return
    previous = plan!
    floor.walls.forEach(([x, z], i) => gates.children[i].position.set(x, 0, z))
  }
}
