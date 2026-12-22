import * as T from 'three'
import { box, group, line, pools, tube } from './art'
import { finish, metal, plate } from './town'
import { gates, loop, pi, track, type Driver, type World } from '../shared/sim'

const sea = 0x124864,
  paper = 0xffecc7,
  coal = 0x112436,
  coral = 0xf04a31,
  orange = 0xffad28,
  cyan = 0x43fcea
const turns = ['BREAKWATER', 'THE PIER', 'DRY DOCK', 'HOME RUN']

function stadium(root: T.Group, a: T.Group, lit: T.Group) {
  // Place both grandstands inside the inaccessible infield. The sight line
  // over the rail stays open so players can still see and pass other karts.
  for (const d of [-1, 1]) {
    const stand = group(a, 47, 0, d < 0 ? -7.7 : 10.7)
    stand.rotation.y = d === 1 ? 0 : pi
    box(stand, coal, 0, 0.51, 0.13, 31.75, 0.9, 0.43)
    box(stand, d === 1 ? 0x2f8183 : coral, 0, 0.95, 0.16, 31.78, 0.16, 0.46)
    for (let row = 0; row < 3; row++) {
      const h = 1.05 + 0.4 * row,
        z = -0.5 - row * 1.07
      box(stand, 0x284256, 0, h - 0.31, z, 31.52, 0.61, 1.075)
      box(stand, paper, 0, h, z + 0.455, 31.51, 0.065, 0.139)
      for (let seat = 0; seat < 30; seat++) {
        const j = row * 30 + seat
        if ((seat + 2) % 8 === 0) continue
        const x = seat - 14.5
        box(stand, 0x14708b, x, h + 0.178, z - 0.126, 0.749, 0.351, 0.55)
        if ((j * 13 + (d + 1) * 7) % 9 < 3) continue
        const height = 0.406 + ((j * 19) % 11) * 0.017
        const shirt = [0x39aca7, 0xffc23d, 0xf0e4bf, 0xc14844, 0x5165a7, 0x60b3db][(j * 11 + row) % 6]
        box(stand, shirt, x, h + 0.146 + height * 0.5, z, 0.399, height, 0.285)
        const head = h + 0.265 + height
        box(stand, [0xab7458, 0xe6ab7d, 0x9f6549, 0xf1c8a5][j % 4], x, head, z, 0.259, 0.278, 0.239)
        box(stand, j % 4 === 3 ? 0xbe8b4b : coal, x, head + 0.129, z - 0.008, 0.282, 0.094, 0.253)
        if (j % 5 === 0) {
          box(stand, paper, x + 0.206, head - 0.019, z, 0.121, 0.498, 0.109).rotation.z = -0.26
          box(stand, shirt, x + 0.281, head + 0.216, z, 0.169, 0.117, 0.142)
        }
      }
    }
    for (let post = -15; post <= 15; post += 5) {
      tube(stand, metal, post, 3.05, -2.8, 0.082, 6)
      line(stand, metal, [post, 3.8, -2.83], [post, 4.72, 0.64], 0.071)
    }
    box(stand, coal, 0, 4.89, -1.15, 32.11, 0.198, 4.51)
    box(stand, d === 1 ? coral : sea, 0, 5.13, 1, 32.111, 0.68, 0.27)
    box(lit, cyan, 47, 4.75, d === 1 ? 11.83 : -8.83, 31.981, 0.083, 0.092)
    for (const x of [36.8, 47, 57.2])
      plate(
        root,
        'HARBOUR   /   RACING',
        x,
        5.145,
        d === 1 ? 11.85 : -8.85,
        8.25,
        0.56,
        d === 1 ? 0 : pi,
        d === 1 ? '#db3d2e' : '#124864',
        '#fff2d7',
        450,
      )
  }
}

function wallRun(
  root: T.Group,
  a: T.Group,
  lit: T.Group,
  x: number,
  z: number,
  yaw: number,
  width: number,
  dark: boolean,
) {
  const wall = group(a, x, 0, z),
    stripe = group(lit, x, 0, z),
    signs = group(root, x, 0, z)
  wall.rotation.y = stripe.rotation.y = signs.rotation.y = yaw
  box(wall, coal, 0, 3.788, 0, width, 7.53, 0.136)
  box(wall, dark ? sea : 0x982f32, 0, 3.51, 0.073, width, 3.56, 0.121)
  box(wall, dark ? 0x398b9d : 0xf04c33, 0, 2.108, 0.146, width, 0.558, 0.068)
  box(wall, metal, 0, 5.5, 0.151, width, 0.448, 0.074)
  for (const y of [1.37, 1.66, 5.18, 6.9])
    box(stripe, y > 4 ? (dark ? cyan : orange) : paper, 0, y, 0.202, width, 0.059, 0.04)
  const stations = Math.max(1, Math.floor(width / 8.3))
  const span = width / stations
  for (let j = 0; j < stations; j++) {
    const at = (j + 0.5) * span - width * 0.5
    box(wall, metal, at - span * 0.5, 3.374, 0.232, 0.232, 6.671, 0.255)
    if (j % 2 === 0) {
      for (let s = -2; s <= 2; s++) {
        const stripeX = at + s * 1.17
        for (const d of [-1, 1])
          box(stripe, paper, stripeX, 3.663 + d * 0.533, 0.209, 0.46, 1.451, 0.058).rotation.z = d * 0.69
      }
    } else
      plate(
        signs,
        'HARBOUR',
        at,
        3.677,
        0.24,
        span * 0.844,
        1.714,
        0,
        dark ? '#124864' : '#982f32',
        '#fff2d9',
        512,
      )
    for (let i = 0; i < 6; i++)
      box(
        wall,
        i % 2 ? 0x415165 : 0x32465c,
        at + (span * (i - 2.5)) / 6,
        6.19,
        0.145,
        span / 6 - 0.051,
        0.973,
        0.085,
      )
  }
}

export function decorateHall(root: T.Group, a: T.Group, lit: T.Group, low: boolean) {
  wallRun(root, a, lit, 79.966, 1, -pi / 2, 48.51, true)
  wallRun(root, a, lit, 15.24, 1, pi / 2, 48.51, false)
  wallRun(root, a, lit, 47.59, 25.578, pi, 64.88, true)
  wallRun(root, a, lit, 61.051, -23.818, 0, 37.9, false)
  wallRun(root, a, lit, 22.4, -23.818, 0, 14.58, false)
  if (!low) stadium(root, a, lit)
  else {
    for (const z of [-7.52, 10.52]) {
      box(a, coal, 47, 1.452, z, 31.91, 2.849, 0.52)
      box(lit, cyan, 47, 2.95, z, 32, 0.08, 0.56)
      plate(
        root,
        'HARBOUR   /   RACING',
        47,
        1.931,
        z + (z < 0 ? -0.33 : 0.33),
        18.78,
        1.824,
        z < 0 ? pi : 0,
        '#112436',
        '#fff3cb',
        640,
      )
    }
  }
  // Colour-coded marina corners and arrows face an approaching driver.
  for (let i = 0; i < 4; i++) {
    const arc = (pi * 11) / 2,
      t = [18, 31 + arc, 61 + 2 * arc, 74 + 3 * arc][i] + arc * 0.478
    const point = track(t, 17.13)
    const sign = group(a, point.x, 0, point.z),
      edge = group(lit, point.x, 0, point.z),
      ink = group(root, point.x, 0, point.z)
    sign.rotation.y = edge.rotation.y = ink.rotation.y = -point.yaw + 1.224
    const hue = [coral, 0x177287, 0xab3937, sea][i]
    box(sign, coal, 0, 2.481, 0, 7.39, 3.287, 0.25)
    box(sign, hue, 0, 2.451, 0.151, 7.071, 2.95, 0.073)
    for (const d of [-1, 1]) {
      tube(sign, coal, d * 2.66, 0.621, 0, 0.117, 1.228)
      box(edge, paper, 0, 2.486 + 1.511 * d, 0.223, 7.195, 0.052, 0.052)
    }
    const bg = '#' + hue.toString(16).padStart(6, '0')
    plate(ink, '0' + (i + 1) + '   /   ' + turns[i], 0, 3.205, 0.21, 6.605, 0.919, 0, bg, '#fff1d1', 512)
    for (let j = -2; j <= 2; j++)
      for (const d of [-1, 1])
        box(edge, 0xffe66f, j * 1.17, 1.928 + d * 0.306, 0.226, 0.382, 0.969, 0.047).rotation.z = d * 0.79
  }
}

export function trackSignals(root: T.Group, a: T.Group, lit: T.Group, low: boolean) {
  const streamers = finishStreamers(root, low ? 73 : 149)
  const lights: T.MeshBasicMaterial[] = []
  const rows: T.Group[] = []
  const ghost: number[][] = []
  for (let j = 0; j < gates; j++) {
    const t = (j * loop) / gates,
      q = track(t)
    const dark = group(a, q.x, 0, q.z)
    const signal = group(root, q.x, 0, q.z),
      painted = group(lit, q.x, 0, q.z)
    signal.rotation.y = dark.rotation.y = painted.rotation.y = -q.yaw
    for (const d of [-1, 1]) {
      const x = d * 4.87
      if (j !== 0) {
        box(dark, coal, x, 1.53, 0, 0.394, 2.197, 0.392)
        box(dark, paper, x, 1.06, 0, 0.438, 0.118, 0.427)
        box(dark, coal, x, 2.56, 0, 0.65, 0.61, 0.636)
        box(signal, paper, x, 1.837, 0, 0.099, 1.099, 0.451)
        box(signal, paper, x, 2.546, 0, 0.487, 0.427, 0.657)
        box(signal, paper, x, 2.541, 0, 0.665, 0.43, 0.474)
        if (!low)
          plate(
            root,
            String(j),
            q.x + Math.cos(q.yaw) * x + Math.sin(q.yaw) * -0.346,
            2.548,
            q.z + Math.sin(q.yaw) * x + Math.cos(q.yaw) * 0.346,
            0.42,
            0.399,
            -q.yaw,
            '#122b41',
            '#ffefca',
            64,
          )
      }
      if (j) box(signal, paper, d * 2.838, 0.061, 0, 3.63, 0.017, 0.091)
      for (const z of [0, 0.49])
        box(painted, j ? 0xffda60 : paper, d * 0.319, 0.085, -1.22 + z, 0.126, 0.014, 0.83).rotation.y =
          d * 0.756
    }
    if (j) {
      finish(signal, false)
      const bulbs = new T.MeshBasicMaterial({ color: 0xf3a337 })
      const merged = signal.children[0] as T.Mesh<T.BufferGeometry, T.Material>
      merged.material.dispose()
      merged.material = bulbs
      lights[j] = bulbs
      ghost.push([q.x, 0.064, q.z, 2.97, 1.63, -q.yaw])
    }
  }
  pools(root, orange, 0.16, ghost)
  // Use a few batched rows for all animated boost arrows.
  const beams = Array.from({ length: 3 }, () => new T.MeshBasicMaterial({ color: 0xdffaff }))
  for (let i = 0; i < 3; i++) rows.push(group(root))
  const chevrons = (t: number, r: number) => {
    const q = track(t, r)
    const m = group(a, q.x, 0.026, q.z)
    const frame = group(lit, q.x, 0.026, q.z)
    frame.rotation.y = m.rotation.y = -q.yaw
    box(m, 0x096496, 0, 0.03, 0, 2.754, 0.031, 3.557)
    box(m, 0x188ce0, 0, 0.057, 0, 2.459, 0.018, 3.281)
    for (const d of [-1, 1]) box(frame, cyan, d * 1.337, 0.064, 0, 0.092, 0.044, 3.562)
    for (let i = 0; i < 3; i++) {
      const stripe = group(rows[i], q.x, 0, q.z)
      stripe.rotation.y = -q.yaw
      for (const d of [-1, 1])
        box(stripe, paper, d * 0.516, 0.106, i - 1, 1.237, 0.021, 0.24).rotation.y = -d * 0.537
    }
  }
  const build = () => {
    rows.forEach((row, i) => {
      finish(row, false)
      const mesh = row.children[0] as T.Mesh<T.BufferGeometry, T.Material>
      mesh.material.dispose()
      mesh.material = beams[i]
    })
    finish(lit, false)
    const mesh = lit.children[0] as T.Mesh<T.BufferGeometry, T.Material>
    mesh.material.dispose()
    mesh.material = new T.MeshBasicMaterial({ vertexColors: true })
  }
  const update = (w: World, p: Driver, now: number, reduced: boolean) => {
    streamers(w, p, now, reduced)
    const next = w.step === 'race' && p.kart >= 0 && !p.finish ? (p.gate + 1) % gates : -1
    for (let j = 1; j < gates; j++) {
      lights[j].color.setHex(j === next ? 0x58ffb0 : 0xe7a338)
    }
    const phase = (((now % 683) + 683) % 683) / 683
    for (let i = 0; i < 3; i++)
      beams[i].color.setHex(reduced || Math.floor(phase * 3) === 2 - i ? 0xeaffff : 0x62dcff)
  }
  return { chevrons, build, update }
}

// Two banks of paper streamers arc over the line. All strips share a
// single draw call and deterministic ballistic trajectories.
function finishStreamers(root: T.Group, count: number) {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(0.066, 0.149),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    count,
  )
  root.add(mesh)
  mesh.visible = false
  mesh.frustumCulled = false
  const frame = new T.Object3D()
  const bits = Array.from({ length: count }, (_, j) => {
    mesh.setColorAt(j, new T.Color([cyan, orange, coral, paper, 0xa282ff][j % 5]))
    return {
      edge: j % 2 ? -1 : 1,
      delay: (((j * 47) % count) / count) * 1.16,
      offset: ((j * 133) % 117) * 0.044,
      rate: 4.68 + ((j * 37) % 32) * 0.084,
      lift: 3.1 + ((j * 41) % 51) * 0.079,
      swirl: 0.67 + ((j * 23) % 18) * 0.073,
    }
  })
  return (w: World, p: Driver, now: number, reduced: boolean) => {
    const places = w.step === 'places' && !w.stop
    const age = (places ? now - w.since : p.finish ? now - w.trackStart - p.finish : -1) * 0.001
    mesh.visible = !reduced && age >= 0 && age < 3.9 && (places || w.step === 'race')
    if (!mesh.visible) return
    bits.forEach((b, j) => {
      const t = age - b.delay
      const h = 2.2 + b.lift * t - 4.905 * t * t
      const x = 44.27 + b.offset + t * 2.08
      const z = -16 + b.edge * (4.5 - b.rate * t + 0.174 * Math.sin((j + t * 14) * b.swirl))
      frame.position.set(x, h, z)
      frame.rotation.set(j + t * 7.9, b.swirl * (j - t * 9), b.edge * age * 3.97 + j)
      frame.scale.setScalar(t > 0 && h > 0.075 ? 1 : 0)
      frame.updateMatrix()
      mesh.setMatrixAt(j, frame.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}
