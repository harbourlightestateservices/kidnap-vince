import { speedboat, hitch } from './wakeboat'
import { crossWind, targetHeight, targetRings } from '../../shared/festival/alpine-flight'
import * as T from 'three'
import {
  altitude,
  bank,
  bend,
  curve,
  flight,
  fork,
  grade,
  heading,
  jumps,
  marker,
  deckSurface,
  towDistance,
  towLead,
  lipHeight,
  park,
  snow,
  surface,
  water,
  type Marker,
  type Run,
} from '../../shared/festival/alpine-course'
import { group, line, tube, box, ball, ring } from '../art'
import { coral, sunny, ink, cream, ice, mint, place, track } from './alpine-land'
import { snowStation } from './snow-park'
import { sledGate } from './alpine-sled'
import { ModelKit } from './kit'

const { PI, sin, cos } = Math
const tau = PI * 2

function stripe(kit: ModelKit, r: Run, pro = false) {
  return kit.paint(256, 256, (c) => {
    const sled = r.stop === 57
    c.fillStyle = pro ? '#251c42' : sled ? '#127b83' : r.stop === 54 ? '#135489' : '#4461a8'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = pro ? '#ffbe38' : sled ? '#57ffcb' : '#ff6439'
    c.fillRect(0, 0, 17, 256)
    c.fillRect(239, 0, 17, 256)
    c.fillRect(0, 0, 256, 19)
    for (let j = 0; j < 3; j++) {
      const y = 25 + 70 * j
      c.fillStyle = pro || j === 1 ? '#ffdc46' : '#fffbeb'
      c.beginPath()
      c.moveTo(39, y + 44)
      c.lineTo(128, y)
      c.lineTo(217, y + 44)
      c.lineTo(217, y + 73)
      c.lineTo(128, y + 29)
      c.lineTo(39, y + 73)
      c.closePath()
      c.fill()
    }
  })
}
function pad(kit: ModelKit, root: T.Object3D, r: Run, m: Marker, tex: T.Texture) {
  const length = jumps(r) || m.feature || m.sled === 'jump' ? 6.5 : 4.8
  const geo = new T.PlaneGeometry(1, 1, 9, 12)
  const deck = kit.mesh(root, geo, new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide }))
  deck.frustumCulled = false
  const pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv')
  const update = (t: number) => {
    for (let i = 0; i < pos.count; i++) {
      const x = m.x + (uv.getX(i) * 2 - 1) * m.radius
      const s = m.s - (1 - uv.getY(i)) * length
      const y = deckSurface(r, m, s, x, t) + (r.stop === 54 ? 0.008 : 0.085)
      pos.setXYZ(i, bend(r, s) + x, y, -s)
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
  update(0)
  return update
}

function pole(kit: ModelKit, g: T.Object3D, r: Run, color: number, sign: number) {
  const root = group(g)
  if (water(r)) {
    tube(root, ink, 0, 0.054, 0, 0.424, 0.292)
    tube(root, color, 0, 0.33, 0, 0.375, 0.52, 0.61)
    tube(root, cream, 0, 0.36, 0, 0.32, 0.096, 0.94)
    tube(root, ink, 0, 1.04, 0, 0.038, 1.064)
    ball(root, sunny, 0, 1.598, 0, 0.104)
    box(root, color, sign * 0.298, 1.29, 0, 0.608, 0.422, 0.046)
    box(root, cream, sign * 0.273, 1.29, 0.028, 0.318, 0.147, 0.041)
  } else if (r.stop === 55) {
    tube(root, color, 0, 1, 0, 0.071, 2.5)
    tube(root, cream, 0, 0.462, 0, 0.081, 0.287)
    tube(root, ink, 0, 0.193, 0, 0.088, 0.27)
    tube(root, color, sign * 1.3, 1, 0, 0.064, 2.5)
    box(root, color, sign * 0.65, 1.536, 0, 1.3, 0.952, 0.055)
    const peak = group(root, sign * 0.65, 1.51, 0.037)
    for (const a of [-1, 1]) box(peak, cream, a * 0.14, 0, 0, 0.117, 0.524, 0.051).rotation.z = a * 0.609
    box(root, cream, sign * 0.65, 1.954, 0, 1.3, 0.058, 0.085)
  } else {
    const h = r.stop === 57 ? 0.959 : 2.46
    tube(root, ink, 0, h * 0.44, 0, 0.099, h * 1.2)
    tube(root, color, 0, h * 0.66, 0, 0.117, h * 0.68)
    tube(root, cream, 0, h * 0.58, 0, 0.126, h * 0.174)
    ball(root, sunny, 0, h, 0, 0.152)
    if (r.stop === 56) {
      box(root, coral, sign * 0.462, h * 0.781, 0, 0.929, 0.883, 0.051)
      box(root, cream, sign * 0.381, h * 0.8, 0, 0.137, 0.772, 0.085).rotation.z = -sign * 0.417
    }
  }
  return kit.pack(root)
}
function aerial(kit: ModelKit, root: T.Object3D, r: Run, m: Marker, index: number) {
  const g = group(root)
  g.position.copy(track(r, m.s, m.x, m.y))
  const glide = r.stop === 58
  const radius = m.radius,
    color = glide ? 0xe56f2b : 0x1a708f
  const hoop = (paint: number, z: number, rad: number, width: number) => {
    if (!glide) return ring(g, paint, 0, 0, z, rad, width)
    const end = Math.asin(0.38)
    const arc = new T.Mesh(
      new T.TorusGeometry(rad, width, 8, 24, PI + 2 * end),
      new T.MeshStandardMaterial({ color: paint }),
    )
    arc.rotation.z = PI - end
    arc.position.z = z
    g.add(arc)
  }
  hoop(ink, -0.143, radius + 0.167, 0.25)
  hoop(color, 0.04, radius + 0.208, 0.169)
  hoop(glide ? sunny : mint, 0.11, radius, 0.113)
  for (let k = 0; k < 12; k++) {
    const turn = (k * tau) / 12
    if (glide && cos(turn) > 0.38) continue
    const p = group(g, sin(turn) * (radius + 0.192), cos(turn) * (radius + 0.192), 0.17)
    p.rotation.z = -turn
    box(p, k % 3 ? cream : sunny, 0, 0, 0, k % 3 ? 0.34 : 0.751, 0.441, 0.28)
    if (k % 3 === 0) {
      box(p, color, 0, 0.766, 0, 0.624, 1.051, 0.179)
      box(p, cream, 0, 0.852, 0.088, 0.256, 0.5, 0.163)
    }
  }
  if (!glide) {
    for (const sign of [-1, 1]) {
      line(g, ink, [radius * sign, 0, 0], [36 * sign, 5, 0], 0.049)
      for (let j = 0; j < 5; j++) {
        const a = (radius + 0.9 + 1.193 * j) * sign
        box(
          g,
          (j + index) % 2 ? coral : cream,
          a,
          0.161 * (Math.abs(a) - radius) - 0.286,
          0,
          0.867,
          0.57,
          0.096,
        ).rotation.z = sign * 0.17
      }
    }
  } else {
    for (const side of [-1, 1]) {
      const x = side * (radius + 0.17) * Math.sqrt(1 - 0.38 ** 2)
      ball(g, sunny, x, (radius + 0.17) * 0.38, 0, 0.319)
      // Dotted top half gives a pilot an aiming circle without drawing
      // a solid beam across the centre of the canopy.
      for (let j = 0; j < 8; j++) {
        const a = (j + 0.5) * 0.146
        ball(g, sunny, side * radius * sin(a), radius * cos(a), 0, 0.093)
      }
    }
    const lift = group(root)
    lift.position.copy(g.position)
    const material = kit.keep(
      new T.MeshBasicMaterial({
        color: 0xffcb64,
        transparent: true,
        opacity: 0.32,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    for (let j = 0; j < 3; j++) {
      const spiral = new T.BufferGeometry()
      const coords: number[] = []
      const faces: number[] = []
      for (let k = 0; k < 32; k++) {
        const phase = k / 31
        const turn = tau * (phase * 0.712 + j / 3),
          h = phase * 8 - 5
        const x = cos(turn) * 3.462,
          z = sin(turn) * 3.462 - 3.45
        coords.push(x, h, z, x, h + 0.34 * sin(phase * PI), z)
        if (k) faces.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k, 2 * k - 1, 2 * k + 1)
      }
      spiral.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
      spiral.setIndex(faces)
      kit.mesh(lift, spiral, material)
    }
    return { gate: kit.pack(g), lift }
  }
  return { gate: kit.pack(g), lift: undefined }
}

// One batch for all of the course windsocks. Anchor them to the ring
// frame and let gravity lower the tips during lulls.
function windsocks(kit: ModelKit, scene: T.Scene, r: Run, seed: number, route: Marker[]) {
  const source = new T.Group()
  for (let i = 0; i < 5; i++)
    tube(source, i % 2 ? cream : coral, 0, 0.16 + i * 0.348, 0, 0.232 - i * 0.021, 0.351, 0.9)
  const tubeMesh = kit.pack(source).children[0] as T.Mesh
  const flags = kit.keep(new T.InstancedMesh(tubeMesh.geometry, tubeMesh.material, route.length))
  flags.frustumCulled = false
  flags.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(flags)
  const pin = new T.Object3D()
  return (s: number, t: number) => {
    let n = 0
    for (const m of route) {
      if (m.s < s - 10 || m.s > s + 240) continue
      const wind = crossWind(r, seed, m.s, t * 1000)
      const radius = m.radius + 0.17
      const glide = r.stop === 58
      const x = m.x + (glide ? Math.sign(m.x) * radius * Math.sqrt(1 - 0.38 ** 2) : 0)
      const h = glide ? radius * 0.38 : radius + 1.224
      pin.position.set(bend(r, m.s) + x, altitude(r, m.s) + m.y + h, -m.s + 0.14)
      pin.rotation.z = Math.PI + Math.atan(wind * 2.24) + sin(t * 4.37 + m.s) * 0.087
      pin.updateMatrix()
      flags.setMatrixAt(n++, pin.matrix)
    }
    flags.count = n
    flags.instanceMatrix.needsUpdate = true
  }
}

function finish(kit: ModelKit, scene: T.Scene, r: Run) {
  const g = group(scene)
  place(g, r, r.length, 0, 0.04)
  if (flight(r)) {
    const colors = [cream, coral, cream, sunny]
    for (const [i, radius] of targetRings.entries()) {
      const puck = tube(g, colors[i], 0, targetHeight(radius) - g.position.y - 0.076, 0, radius, 0.152)
      puck.rotation.y = PI / 16
    }
    for (const s of [-1, 1]) {
      tube(g, ink, 13 * s, 3.68, 0, 0.123, 7.6)
      tube(g, coral, 13 * s, 6.399, 0, 0.131, 2.43)
      box(g, sunny, 13 * s + 1.43, 6.628, 0, 2.85, 1.33, 0.132)
    }
    return kit.pack(g)
  }
  const span = r.edge + 1
  for (const side of [-1, 1]) {
    box(g, ink, side * span, 2.558, 0, 0.517, 7.44, 0.58)
    for (let j = 0; j < 8; j++) box(g, j % 2 ? coral : cream, side * span, j * 0.65, 0, 0.593, 0.65, 0.685)
  }
  box(g, ink, 0, 5.557, 0, span * 2 + 0.83, 1.87, 0.418)
  const count = 32
  for (let j = 0; j < count; j++)
    for (let k = 0; k < 2; k++) {
      const width = (span * 2) / count
      box(g, (j + k) % 2 ? cream : ink, width * (j + 0.5) - span, 4.994 + 0.83 * k, 0.217, width, 0.832, 0.05)
    }
  box(g, sunny, 0, 4.543, 0, span * 2 + 0.71, 0.156, 0.531)
  return kit.pack(g)
}

function gondola(kit: ModelKit, scene: T.Scene, r: Run) {
  const lift = group(scene)
  const red = 0xc33834
  const cabin = group(lift)
  box(cabin, ink, 0, -0.101, 0, 3.3, 0.185, 3.43)
  box(cabin, red, 0, 2.6, 0, 3.58, 0.184, 3.53)
  for (const sign of [-1, 1]) {
    box(cabin, red, 1.57 * sign, 0.389, 0, 0.144, 0.776, 3.22)
    box(cabin, ink, 1.56 * sign, 0.81, 0, 0.17, 0.084, 3.21)
    line(cabin, cream, [1.562 * sign, 0.7, 0], [1.562 * sign, 2.53, 0], 0.065)
    box(cabin, red, sign * 1.487, 1.222, -1.58, 0.181, 2.485, 0.15)
    box(cabin, ink, sign * 1.358, 1.222, -1.58, 0.065, 2.485, 0.15)
    box(cabin, sunny, sign * 1.246, 0.995, -1.463, 0.077, 1.352, 0.097)
    line(cabin, sunny, [sign * 1.246, 1.658, -1.46], [sign * 1.5, 1.658, -1.58], 0.043)
  }
  box(cabin, ink, 0, 2.424, -1.574, 3.071, 0.217, 0.163)
  box(cabin, red, 0, 0.317, 1.14, 3.068, 0.67, 0.7)
  box(cabin, ink, 0, 0.665, 1.14, 3.064, 0.145, 0.774)
  for (let j = 0; j < 7; j++) box(cabin, 0x9fa7a4, 0, 0.005, -1.538 + 0.333 * j, 2.897, 0.015, 0.054)
  kit.pack(cabin)
  const doors = [-1, 1].map((side) => {
    const door = group(lift, 0, 0, -1.584)
    box(door, red, 0, 0.307, 0, 1.375, 0.686, 0.128)
    box(door, cream, 0, 0.592, 0.021, 1.381, 0.057, 0.141)
    box(door, ink, side * -0.656, 1.425, 0, 0.062, 2.005, 0.091)
    box(door, ink, 0, 0.729, 0, 1.37, 0.14, 0.142)
    box(door, cream, 0, 0.744, 0.08, 1.239, 0.045, 0.05)
    return kit.pack(door)
  })
  const cables = group(scene)
  for (const side of [-1, 1]) {
    const x = side * (r.edge + 5)
    for (let j = 0; j < 10; j++) {
      const s = (j * r.length) / 10
      line(
        cables,
        0x34384d,
        [x, altitude(r, s) + 10, -s],
        [x, altitude(r, s + r.length / 10) + 10, -s - r.length / 10],
        0.077,
      )
      box(cables, 0x33465a, x, altitude(r, s) + 4, -s, 0.422, 12, 0.41)
      box(cables, ink, x, altitude(r, s) + 10, -s, 3, 0.277, 0.574)
      const z = s + r.length * 0.05
      const y = altitude(r, z) + 7
      box(cables, red, x, y, -z, 2.46, 1.161, 2.46)
      box(cables, 0x193752, x, y + 1, -z, 2.44, 0.925, 2.44)
      box(cables, red, x, y + 1.548, -z, 2.58, 0.197, 2.58)
      box(cables, ink, x, y + 2.242, -z, 0.183, 1.754, 0.193)
    }
  }
  kit.pack(cables)
  return (time: number) => {
    lift.visible = time < r.start
    const approach = 1 - curve((time + 4600) / 4670)
    const open = curve((time + 300) / 743)
    const disembark = curve((time - 244) / (r.start - 244))
    const s = 62 * approach
    const x = bend(r, s)
    lift.position.set(x, altitude(r, s) + 1.53 * approach + 0.12, -s + disembark * 4.23)
    lift.rotation.set(0, -heading(r, s) * (1 - disembark), 0.036 * sin(time * 0.002) * approach, 'YXZ')
    doors.forEach((g, i) => (g.position.x = (i ? 1 : -1) * (0.68 + 1.43 * open)))
    return { s, disembark }
  }
}

// A single moving batch covers only the visible stretch of the channel.
function channel(kit: ModelKit, scene: T.Scene, r: Run) {
  const source = new T.Group()
  tube(source, ink, 0, 0.036, 0, 0.231, 0.126)
  tube(source, coral, 0, 0.244, 0, 0.227, 0.57, 0.55)
  tube(source, cream, 0, 0.281, 0, 0.193, 0.164, 0.83)
  const shape = kit.pack(source).children[0] as T.Mesh
  const floats = kit.keep(new T.InstancedMesh(shape.geometry, shape.material, 54))
  floats.name = 'channel-floats'
  floats.frustumCulled = false
  floats.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(floats)
  const pin = new T.Object3D()
  return (progress: number, t: number, _x: number, _y: number, lead: number) => {
    let count = 0
    const start = Math.max(0, Math.floor((progress - 13) / 7) * 7)
    const end = Math.min(r.length, progress + 157)
    for (let s = start; s < end; s += 7) {
      for (const sign of [-1, 1]) {
        const x = sign * (r.edge + 0.41)
        const trail = progress + lead - s
        const height = surface(r, s, x, t, trail)
        pin.position.set(bend(r, s) + x, height, -s)
        pin.rotation.set(0.079 * sin(t * 2.44 + s), 0, 0.44 * bank(r, s, x, t, trail) + 0.057 * sin(3.4 * t + x + s))
        pin.updateMatrix()
        floats.setMatrixAt(count++, pin.matrix)
      }
    }
    floats.count = count
    floats.instanceMatrix.needsUpdate = true
  }
}

export class Course {
  private updates: ((s: number, t: number, riderX: number, riderY: number, lead: number) => void)[] = []
  private lift?: ReturnType<typeof gondola>
  private boat?: T.Group
  private rope?: T.Mesh
  private tow?: T.BufferAttribute
  private readonly hitchPoint = new T.Vector3()
  private readonly linePoint = new T.Vector3()
  markers: Marker[] = []
  constructor(
    kit: ModelKit,
    scene: T.Scene,
    private r: Run,
    seed: number,
  ) {
    const deckTex = jumps(r) || park(r) || r.stop === 57 ? stripe(kit, r) : undefined
    const proTex = park(r) ? stripe(kit, r, true) : undefined
    if (snow(r)) this.lift = gondola(kit, scene, r)
    if (r.stop === 54) {
      this.boat = speedboat(kit, scene)
      const geo = kit.keep(new T.BufferGeometry())
      this.tow = new T.BufferAttribute(new Float32Array(13 * 6 * 3), 3)
      geo.setAttribute('position', this.tow)
      const faces: number[] = [],
        rgb: number[] = []
      for (let j = 0; j < 13; j++)
        for (let k = 0; k < 6; k++) {
          const a = j * 6 + k,
            b = j * 6 + ((k + 1) % 6)
          if (j) faces.push(a - 6, b - 6, a, a, b - 6, b)
          const c = new T.Color(k < 3 ? 0xd96c1c : 0xffca45)
          rgb.push(c.r, c.g, c.b)
        }
      geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      geo.setIndex(faces)
      this.rope = new T.Mesh(
        geo,
        kit.keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })),
      )
      this.rope.frustumCulled = false
      scene.add(this.rope)
    }
    finish(kit, scene, r)
    for (let j = 0; j < r.count; j++) {
      const m = marker(r, seed, j)
      this.markers.push(m)
      if (flight(r)) {
        const { gate, lift } = aerial(kit, scene, r, m, j)
        this.updates.push((s, t) => {
          gate.visible = m.s > s - 10 && m.s < s + 275
          if (lift) {
            lift.visible = gate.visible
            lift.rotation.y = t * 1.658
          }
        })
        continue
      }
      const g = group(scene)
      const extra = proTex && fork(r, seed, j, m)
      if (extra && proTex) {
        pad(kit, g, r, extra, proTex)
        snowStation(kit, g, r, extra, j)
      }
      const color = r.stop === 57 ? mint : j % 2 ? 0x247fc8 : coral
      const posts = [-1, 1].map((side) => {
        const post = pole(kit, g, r, color, side)
        if (water(r)) post.name = 'buoy' + j + (side < 0 ? 'L' : 'R')
        return { post, side, deflect: 0 }
      })
      const position = (t: number, ahead = 20, riderX = 0, riderY = 0, lead = towDistance) => {
        posts.forEach((entry) => {
          const { post, side } = entry
          let x = m.x + side * m.radius,
            push = 0
          // Floating posts yield to a passing board. Retain the side of
          // first contact through a carve. Gate scoring still uses m.x.
          if (water(r)) {
            const overlap = (r.stop === 53 ? 0.94 : 1.18) - Math.abs(x - riderX)
            const reach = curve((3.4 - ahead) / 2) * curve((ahead + 4.5) / 2.5) * curve((1.7 - riderY) / 0.65)
            if (!reach || overlap < -0.3) entry.deflect = 0
            else if (overlap > 0) {
              entry.deflect ||= Math.sign(x - riderX) || side
              push = entry.deflect * overlap * reach
              x += push
            }
          }
          const trail = lead - ahead
          const floor = surface(r, m.s, x, t, trail) + (m.feature ? lipHeight(m.feature) : m.sled === 'jump' ? 0.91 : 0)
          post.position.set(bend(r, m.s) + x, floor, -m.s)
          post.position.y -= Math.abs(push) * 0.096
          post.rotation.z = water(r) ? bank(r, m.s, x, t, trail) * 0.31 + 0.08 * sin(m.s + t * 2) - 0.68 * push : 0
        })
      }
      position(0)
      const update = deckTex && (r.stop !== 55 || m.feature) ? pad(kit, g, r, m, deckTex) : null
      if (m.feature) snowStation(kit, g, r, m, j)
      if (m.sled) sledGate(kit, g, r, m)
      if (jumps(r) && !m.feature) {
        const lip = group(g)
        box(lip, coral, 0, 0.077, 0, m.radius * 2.03, 1.38, 0.095)
        box(lip, cream, 0, 0.635, 0, m.radius * 2.05, 0.21, 0.133)
        kit.pack(lip)
        this.updates.push((_s, t) => {
          lip.position.set(bend(r, m.s) + m.x, deckSurface(r, m, m.s, m.x, t) - 0.792, -m.s)
          lip.rotation.y = -heading(r, m.s)
        })
      }
      this.updates.push((s, t, riderX, riderY, lead) => {
        g.visible = m.s > s - (m.feature ? 25 : 12) && m.s < s + 141
        if (g.visible && water(r)) {
          position(t, m.s - s, riderX, riderY, lead)
          update?.(t)
        }
      })
    }
    if (water(r)) this.updates.push(channel(kit, scene, r))
    if (flight(r)) this.updates.push(windsocks(kit, scene, r, seed, this.markers))
  }
  liftAt(time: number) {
    return this.lift?.(time)
  }
  draw(s: number, t: number, handle: T.Vector3, riderX: number, riderY: number) {
    const r = this.r
    const lead = this.boat ? towLead(r, s, riderX, riderY) : towDistance
    for (const update of this.updates) update(s, t, riderX, riderY, lead)
    if (this.boat && this.tow) {
      const bow = s + lead
      const load = curve(Math.abs(riderX) / r.edge)
      this.boat.position.set(bend(r, bow), surface(r, bow, 0, t, 0) + 0.028, -bow)
      this.boat.rotation.set(
        0.022 + grade(r, bow, 0, t) * 0.418, -heading(r, bow),
        sin(t * 2.76) * 0.035 - 0.021 * Math.sign(riderX) * load, 'YXZ',
      )
      const tow = this.boat.localToWorld(this.hitchPoint.set(...hitch))
      const a = this.linePoint
      const slack = 0.166 - 0.123 * load + 0.112 * curve(riderY / 2)
      for (let j = 0; j < 13; j++) {
        a.lerpVectors(handle, tow, j / 12)
        a.y -= slack * sin((j * PI) / 12)
        const width = 0.008 + j * 0.00138
        for (let k = 0; k < 6; k++)
          this.tow.setXYZ(j * 6 + k, a.x + width * cos((k * tau) / 6), a.y + width * sin((k * tau) / 6), a.z)
      }
      this.tow.needsUpdate = true
    }
  }
}
