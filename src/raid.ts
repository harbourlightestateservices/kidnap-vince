import { west,east,streets,crossRoads,summitZ } from '../shared/blocks'
import { cityEntrances,escapeDoor,entrances, closestEntrance, nearbyEntrance, turnMs, escapeMs, drivewayHeight } from '../shared/getaway'
import { vehicleIndex, atWheel } from '../shared/fleet'
import { stopX } from '../shared/road'
import { Scenery, jetSki, skiHeight } from './hiding'
import { RaidSignals } from './raidSignals'
import { mapSignals, raidCue } from './raidIntel'
import { keys } from './bindings'
import { nearbySpot, enclosed, guarded, occupant, enterMs, searchDoorMs } from '../shared/hiding'
import * as T from 'three'
import { ball, batch, box, group, line, ring, shade, softMask, tube } from './art'
import { StreetPerson } from './street-people'
import {
  beamRange,
  coverDepth,
  coverWidth,
  raidTarget,
  transport,
  viewAngle,
  type Arrival,
  type RaidState,
} from '../shared/raid'
import { angle, clamp, dist, pavement, pi, toward, roadZ, type Point, type World } from '../shared/sim'

const panel = 0x263749,
  black = 0x101820,
  steel = 0x687a82,
  glass = 0x416779,
  trim = 0x425362,
  white = 0xe7e9dd,
  amber = 0xffb827,
  sides = [-1, 1]
type Vehicle = Exclude<Arrival, 'foot'>
const up = (p: Point) => (pavement(p) ? 0.155 : 0.026)

// Reflective stencil assembled from strokes. It stays crisp on the rounded
// panels without requiring a font, an external texture or a second draw call.
function stencil(parent: T.Group, x: number, y: number, z: number, yaw: number, scale: number) {
  const g = group(parent, x, y, z)
  g.rotation.y = yaw
  g.scale.setScalar(scale)
  const paths = [
    [
      [4, 0],
      [0, 0],
      [0, 3],
      [4, 3],
      [4, 6],
      [0, 6],
    ],
    [
      [0, 0],
      [0.5, 6],
      [2, 3.8],
      [3.5, 6],
      [4, 0],
    ],
    [
      [0, 6],
      [2, 0],
      [4, 6],
    ],
    [
      [1, 4],
      [3, 4],
    ],
    [
      [0, 0],
      [4, 0],
    ],
    [
      [2, 0],
      [2, 6],
    ],
  ]
  paths.forEach((path, j) => {
    const x = ([0, 1, 2, 2, 3, 3][j] - 1.5) * 0.44
    for (let k = 1; k < path.length; k++) {
      const [u, v] = path[k - 1],
        [a, b] = path[k]
      box(
        g,
        white,
        x + ((a + u) / 2 - 2) * 0.065,
        (3 - (b + v) / 2) * 0.062,
        0,
        Math.hypot((a - u) * 0.065, (b - v) * 0.062) + 0.075,
        0.084,
        0.008,
      ).rotation.z = Math.atan2((v - b) * 0.062, (a - u) * 0.065)
    }
  })
}

function armoredVan(body: T.Group, frame: T.Group) {
  const wheels: T.Group[] = [],
    doors: T.Group[] = []
  box(body, black, 0, 0.6, 0, 2.3, 0.55, 5.48, 1)
  box(body, panel, 0, 1.56, 0.48, 2.31, 1.97, 4.76, 1)
  box(body, panel, 0, 1.19, -2.11, 2.29, 0.9, 1.43, 1)
  box(body, trim, 0, 1.64, -2.17, 2.24, 0.128, 1.3, 1).rotation.x = -0.093
  box(body, black, 0, 1.98, -1.879, 2.188, 0.878, 0.14, 1).rotation.x = 0.25
  box(body, glass, 0, 1.966, -1.95, 2.04, 0.696, 0.036).rotation.x = 0.25
  box(body, trim, 0, 1.973, -1.969, 0.078, 0.756, 0.054).rotation.x = 0.25
  box(body, steel, 0, 2.241, -1.904, 2, 0.031, 0.019)
  stencil(body, 0, 1.432, -2.835, pi, 0.41)
  box(body, black, 0, 1.07, -2.834, 2.244, 0.53, 0.074)
  box(body, trim, 0, 0.716, -2.84, 2.49, 0.278, 0.235, 1)
  for (let j = 0; j < 5; j++) box(body, steel, 0, 0.936 + j * 0.074, -2.885, 1.154, 0.025, 0.03)
  for (const d of sides) {
    box(body, black, d * 0.71, 1.069, -2.96, 0.079, 0.948, 0.104)
    box(body, white, d * 0.932, 1.16, -2.89, 0.278, 0.182, 0.062)
    box(body, amber, d * 0.932, 0.984, -2.89, 0.278, 0.052, 0.062)
    box(body, black, d * 1.139, 1.995, -1.108, 0.061, 0.831, 1.313, 1)
    box(body, glass, d * 1.178, 1.995, -1.108, 0.019, 0.699, 1.156, 1)
    box(body, steel, d * 1.19, 2.241, -1.108, 0.014, 0.032, 1.084)
    line(body, black, [d * 1.13, 1.63, -1.673], [d * 1.372, 1.82, -1.57], 0.04)
    box(body, trim, d * 1.371, 1.927, -1.58, 0.192, 0.345, 0.139, 1)
    box(body, black, d * 1.156, 1.463, 0.414, 0.036, 1.736, 1.539)
    box(body, trim, d * 1.218, 0.542, 0.391, 0.25, 0.14, 2.038)
    box(body, trim, d * 1.158, 1.399, 2.018, 0.029, 0.107, 1.424)
    box(body, white, d * 1.158, 1.399, -1.144, 0.029, 0.107, 1.378)
    box(body, 0xb12931, d * 0.964, 1.271, 2.862, 0.17, 0.436, 0.071)
    for (let j = 0; j < 4; j++) box(body, black, d * 1.164, 1.912, 1.512 + j * 0.276, 0.036, 0.263, 0.19)
    box(body, black, d * 0.69, 2.577, 0.649, 0.09, 0.13, 3.311)
    for (const z of [-1.89, 1.86]) {
      box(body, trim, d * 1.127, 1.017, z, 0.241, 0.21, 1.24, 1)
      const wheel = group(frame, d * 1.081, 0.51, z)
      wheel.name = 'Patrol wheel'
      tube(wheel, black, 0, 0, 0, 0.509, 0.32).rotation.z = pi / 2
      tube(wheel, steel, d * 0.17, 0, 0, 0.326, 0.045).rotation.z = pi / 2
      tube(wheel, black, d * 0.198, 0, 0, 0.244, 0.032).rotation.z = pi / 2
      for (let j = 0; j < 7; j++) {
        const a = (j * pi * 2) / 7
        box(
          wheel,
          steel,
          d * 0.206,
          Math.sin(a) * 0.183,
          Math.cos(a) * 0.183,
          0.025,
          0.064,
          0.114,
        ).rotation.x = -a
      }
      tube(wheel, trim, d * 0.219, 0, 0, 0.115, 0.034).rotation.z = pi / 2
      batch(wheel)
      wheels.push(wheel)
    }
    const door = group(frame, 1.19 * d, 1.51, 0.436)
    box(door, panel, 0, 0, 0, 0.064, 1.754, 1.545)
    box(door, black, 0.04 * d, 0.467, 0, 0.024, 0.456, 1.052)
    box(door, glass, 0.054 * d, 0.467, 0, 0.009, 0.374, 0.984)
    box(door, steel, 0.064 * d, 0.136, -0.582, 0.04, 0.06, 0.188)
    box(door, white, 0.036 * d, -0.563, 0, 0.023, 0.076, 1.536)
    stencil(door, d * 0.044, -0.222, 0, (d * pi) / 2, 0.72)
    batch(door)
    doors.push(door)
  }
  for (let j = 0; j < 4; j++) box(body, trim, 0, 2.619, -0.162 + j * 0.685, 1.96, 0.074, 0.109)
  box(body, black, 0, 2.583, -1.132, 1.81, 0.128, 0.41)
  line(body, black, [0.85, 2.43, 2.07], [0.894, 3.514, 2.31], 0.017)
  return (age: number, roll: number, reduced: boolean) => {
    for (const w of wheels) w.rotation.x = reduced ? 0 : -roll
    for (const d of doors) d.position.z = 0.436 + 1.495 * T.MathUtils.smoothstep(age, 4.28, 5.16)
  }
}

function helicopter(body: T.Group, frame: T.Group) {
  const rotor = group(frame, 0, 1.942, -0.41)
  const tail = group(frame, -0.128, 1.09, 6.15)
  ball(body, panel, 0, 0, -0.28, 1.275, 1.143, 2.662)
  ball(body, glass, 0, 0.158, -1.72, 1.154, 0.929, 1.336)
  ball(body, panel, 0, -0.405, -1.58, 1.166, 0.59, 1.35)
  ball(body, trim, 0, -0.865, -1.875, 0.346, 0.296, 0.381)
  ball(body, white, 0, -0.896, -2.167, 0.237, 0.163, 0.134)
  line(body, black, [0, 1.055, -2.012], [0, 0.507, -3.008], 0.061)
  line(body, black, [0, 0.507, -3.008], [0, -0.32, -2.967], 0.066)
  line(body, panel, [0, 0.145, 1.362], [0, 0.871, 6.18], 0.289)
  box(body, panel, 0, 1.342, 6.067, 0.176, 2.066, 0.533).rotation.x = 0.36
  box(body, amber, 0, 2.25, 6.42, 0.186, 0.193, 0.538).rotation.x = 0.36
  box(body, trim, 0, 0.871, 5.39, 2.52, 0.087, 0.6)
  for (const d of sides) {
    ball(body, trim, d * 0.424, 0.883, 0.07, 0.438, 0.435, 1.476)
    tube(body, black, d * 0.469, 1.043, 1.327, 0.241, 0.671).rotation.x = pi / 2 - 0.077
    box(body, black, d * 1.155, 0.061, -0.393, 0.1, 1.386, 1.8, 1)
    box(body, panel, d * 1.141, 0.036, 0.916, 0.073, 1.319, 0.944, 1)
    box(body, glass, d * 1.185, 0.376, 0.91, 0.026, 0.471, 0.646)
    stencil(body, d * 1.184, -0.239, 0.944, (d * pi) / 2, 0.498)
    line(body, panel, [d * 0.703, 0.935, -1.553], [d * 1.185, 0.155, -1.543], 0.06)
    line(body, panel, [d * 1.185, 0.155, -1.543], [d * 1.067, -0.411, -1.47], 0.063)
    line(body, black, [d * 0.533, 0.558, 3.38], [d * 0.533, 0.558, 3.726], 0.038)
    for (const z of [-1.38, 0.97]) line(body, trim, [d * 0.743, -0.664, z], [d * 1.362, -1.404, z], 0.072)
    line(body, black, [d * 1.362, -1.404, -1.915], [d * 1.362, -1.404, 1.884], 0.08)
    line(body, black, [d * 1.362, -1.404, -1.915], [d * 1.362, -1.155, -2.294], 0.075)
    box(body, amber, d * 1.242, 0.897, 5.4, 0.121, 0.131, 0.571)
  }
  tube(body, steel, 0, 1.557, -0.41, 0.141, 0.836)
  tube(body, black, 0, 1.816, -0.41, 0.383, 0.159)
  for (let i = 0; i < 4; i++) {
    const a = group(rotor)
    a.rotation.y = (i * pi) / 2
    box(a, black, 2.99, 0, 0, 5.98, 0.066, 0.216)
    box(a, amber, 5.829, 0.002, 0, 0.2, 0.068, 0.221)
    box(tail, black, 0, 0, 0, 0.062, 1.973, 0.117).rotation.x = (i * pi) / 2
  }
  batch(rotor)
  batch(tail)
  const ropes = Array.from({ length: 6 }, (_, i) => {
    const rope = tube(
      frame,
      0x464138,
      (i % 2 ? 1 : -1) * 1.466,
      0,
      0.805 - Math.floor(i / 2) * 0.911,
      0.026,
      1,
    )
    return rope
  })
  return (age: number, t: number, reduced: boolean) => {
    rotor.rotation.y = age * (reduced ? 4 : 26)
    tail.rotation.x = age * (reduced ? 6 : 38)
    frame.rotation.x = reduced ? 0 : -0.102 * (1 - t) + Math.sin(age * 2) * 0.012
    for (const rope of ropes) {
      const len = 5 * T.MathUtils.smoothstep(age, 3.8, 5.1) * (1 - T.MathUtils.smoothstep(age, 8, 9.8))
      rope.position.y = -0.443 - len / 2
      rope.scale.y = len
      rope.visible = len > 0.02
    }
  }
}

function launch(body: T.Group, frame: T.Group) {
  box(body, trim, 0, 0.274, 0.4, 2.622, 0.462, 4.592, 1)
  box(body, panel, 0, 0.502, 0.511, 2.213, 0.204, 4.374, 1)
  ball(body, trim, 0, 0.281, -1.734, 1.274, 0.254, 1.528)
  for (const d of sides) {
    line(body, black, [d * 1.252, 0.487, 2.74], [d * 1.252, 0.487, -1.784], 0.322)
    line(body, black, [d * 1.252, 0.487, -1.784], [d * 0.422, 0.523, -3.099], 0.323)
    line(body, steel, [d * 1.309, 0.831, -1.667], [d * 0.389, 0.86, -3.109], 0.036)
    for (let j = 0; j < 5; j++) {
      const z = 2.262 - j * 0.85
      ring(body, trim, d * 1.242, 0.496, z, 0.312, 0.034)
      box(body, steel, d * 1.247, 0.81, z, 0.18, 0.031, 0.094)
    }
    box(body, panel, d * 1.58, 0.473, 0.132, 0.049, 0.52, 1.754)
    stencil(body, d * 1.61, 0.473, 0.132, (d * pi) / 2, 0.88)
    line(body, steel, [d * 0.816, 0.56, 1.424], [d * 0.816, 2.346, 1.713], 0.05)
    box(body, black, d * 0.61, 0.809, 2.649, 0.522, 1.141, 0.513, 1)
    box(body, trim, d * 0.61, 1.146, 2.779, 0.615, 0.526, 0.618, 1)
    box(body, white, d * 0.61, 1.186, 3.097, 0.461, 0.112, 0.012)
    box(body, 0xdf6c20, d * 0.859, 0.649, 2.165, 0.428, 0.338, 0.471, 1)
  }
  line(body, black, [-0.438, 0.515, -3.081], [0.438, 0.515, -3.081], 0.327)
  box(body, trim, 0, 1.027, 1.297, 1.375, 0.919, 0.829)
  box(body, glass, 0, 1.74, 1.117, 1.498, 0.669, 0.089).rotation.x = 0.302
  box(body, black, 0, 2.365, 1.717, 1.942, 0.101, 0.672)
  line(body, steel, [0, 2.381, 1.736], [0, 3.819, 1.748], 0.024)
  const foam = group(frame)
  for (const d of sides)
    for (let j = 0; j < 15; j++) {
      const x = d * (1.446 + 0.179 * j)
      ball(foam, 0x99d9de, x, 0.032, j * 0.48, 0.377 + 0.054 * (j % 3), 0.105, 0.507).rotation.y = d * 0.37
      ball(foam, white, x - d * 0.156, 0.114, j * 0.48, 0.139, 0.065 + (j % 3) * 0.038, 0.339)
    }
  batch(foam)
  return (age: number, t: number, reduced: boolean) => {
    frame.rotation.x = reduced ? 0 : (1 - t) * 0.065 + 0.013 * Math.sin(age * 3.7)
    frame.rotation.z = reduced ? 0 : 0.027 * Math.cos(age * 2.2)
    foam.scale.y = 1 - t
    foam.visible = t < 0.98
  }
}

export function buildTransport(mode: Vehicle) {
  const root = new T.Group(),
    frame = group(root),
    body = group(frame)
  root.userData.onRoad = mode === 'van'
  const move =
    mode === 'van'
      ? armoredVan(body, frame)
      : mode === 'helicopter'
        ? helicopter(body, frame)
        : launch(body, frame)
  batch(body)
  if (mode === 'van') shade(root, 0, 0, 1.94, 3.86, 0.05)
  const lamps = sides.map((d) => {
    const color = d < 0 ? 0xff3043 : 0x278aff
    const lamp = group(
      frame,
      d * (mode === 'helicopter' ? 1.05 : 0.505),
      mode === 'helicopter' ? 0.546 : mode === 'van' ? 2.694 : 2.489,
      mode === 'van' ? -1.13 : mode === 'boat' ? 1.714 : -0.11,
    )
    const block = box(lamp, color, 0, 0, 0, mode === 'helicopter' ? 0.337 : 0.741, 0.154, 0.313)
    block.material = new T.MeshBasicMaterial({ color })
    const glow = new T.Sprite(
      new T.SpriteMaterial({ map: softMask(), color, blending: T.AdditiveBlending, depthWrite: false }),
    )
    lamp.add(glow)
    return { glow, block, d }
  })
  let lastRun = -1, roll = 0
  return {
    root,
    shot(x:number,y:number,z:number,yaw:number,age:number,reduced:boolean,travel=0){
      root.position.set(x,y,z)
      root.rotation.y=yaw
      move(age,mode==='van'?travel/.509:1,reduced)
      for(const {glow,block,d} of lamps){
        const lit=reduced||Math.sin(age*6.6)*d>0
        glow.scale.setScalar(lit?2.6:.24)
        block.material.color.setHex(d<0?0xff3043:0x278aff).multiplyScalar(lit?2.15:.34)
      }
    },
    update(r: RaidState, now: number, reduced: boolean, unit = 0) {
      const age = (now - r.started) / 1000
      const patrol = r.pursuit?.police[unit]
      const launch = r.pursuit?.roads?.[unit]?.launch
      const v = patrol
        ? {
            ...patrol,
            y: r.pursuit?.kind === 'sea' ? 0.08
              : launch && now < r.searchAt ? drivewayHeight(patrol.z, launch) : 0.008,
            t: 0,
          }
        : transport(r, now)
      if (mode === 'van') {
        const step = dist(root.position, v)
        if (lastRun !== r.started || reduced) roll = 0
        else roll += step / 0.509
        lastRun = r.started
      }
      root.position.set(v.x, v.y, v.z)
      root.rotation.y = -v.yaw
      move(r.pursuit?.kind === 'road' ? 0 : age, mode === 'van' ? roll : v.t, reduced)
      for (const { glow, block, d } of lamps) {
        const lit = reduced || Math.sin(age * 6.6) * d > 0
        glow.scale.setScalar(lit ? 2.42 : 0.26)
        block.material.color.setHex(d < 0 ? 0xff3043 : 0x278aff).multiplyScalar(lit ? 2.2 : 0.39)
      }
    },
  }
}

function pool(parent: T.Group) {
  const stamp = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({
      color: 0xffedab,
      map: softMask(),
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  stamp.rotation.x = -pi / 2
  parent.add(stamp)
  return stamp
}
function beam(parent: T.Group) {
  const m = new T.Mesh(
    new T.ConeGeometry(1, 1, 24, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffefba,
      transparent: true,
      opacity: 0.081,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  parent.add(m)
  return m
}
function member(root: T.Group, id: number) {
  const actor = new StreetPerson('officer', id % 3)
  const shaft = beam(actor.root),
    splash = pool(actor.root)
  splash.name = 'SWAT torch pool'
  const torch = box(actor.head, white, 0.089, 0.074, 0.136, 0.036, 0.034, 0.054)
  torch.material = new T.MeshBasicMaterial({ color: 0xfff6b2 })
  root.add(actor.root)
  return { actor, shaft, splash, aimAt: -1, yaw: 0 }
}

// Maintain one small pool of actors, shadow cards and transport meshes.
// Choreography runs in room time. Only rendering is interpolated locally.
export class RaidView {
  private root = new T.Group()
  private team: ReturnType<typeof member>[] = []
  private transports = new Map<Vehicle, ReturnType<typeof buildTransport>>()
  private scenery: Scenery
  // Only players present on the boat get a ski. Keep their original crew indices.
  private skis = new Map<number, ReturnType<typeof jetSki>>()
  private chasing = new Map<string, ReturnType<typeof buildTransport>>()
  private signals = new RaidSignals(this.root)
  private shadow = shade(this.root, 0, 0, 1.992, 3.311)
  private initialized = -1
  private lastTime = 0
  constructor(parent: T.Group) {
    this.scenery = new Scenery(parent)
    parent.add(this.root)
    this.root.visible = false
  }
  private chaseVehicle(key: string, kind: 'sea' | 'road') {
    let craft = this.chasing.get(key)
    if (!craft) {
      craft = buildTransport(kind === 'sea' ? 'boat' : 'van')
      this.chasing.set(key, craft)
      craft.root.visible = false
      this.root.add(craft.root)
    }
    return craft
  }
  prepare() {
    this.signals.prepare()
    this.chaseVehicle('van0','road')
  }
  update(w: World, now: number, cam: T.PerspectiveCamera, reduced: boolean, film: boolean, viewer = -1) {
    const r = w.raid
    this.scenery.update(w, cam, now, reduced, viewer, film)
    this.root.visible = !!r && !film
    if (!r || film) return
    const age = (now - r.started) / 1000,
      search = now >= r.searchAt
    const f = this.initialized === r.started ? 1 - Math.exp(-Math.max(0, now - this.lastTime) / 62) : 1
    this.lastTime = now
    this.initialized = r.started
    for (const a of this.transports.values()) a.root.visible = false
    for (const a of this.team) if (a) a.actor.root.visible = false
    for (const m of this.skis.values()) m.root.visible = false
    for (const m of this.chasing.values()) m.root.visible = false
    const chase = r.pursuit
    if (chase) {
      chase.police.forEach((q, i) => {
        if (q.x < -200) return
        // Convoy patrols share the same launch lane until the cars split up.
        if (chase.kind === 'road' && chase.police.slice(0, i).some((other) => dist(q, other) < 5.95)) return
        const key = r.mode + i
        const craft = this.chaseVehicle(key, chase.kind)
        craft.root.visible = true
        craft.update(r, now, reduced, i)
        if (chase.kind !== 'sea') return
        const v = chase.craft[i]
        let ski = this.skis.get(i)
        if (!ski) {
          ski = jetSki(i)
          this.skis.set(i, ski)
          this.root.add(ski.root)
        }
        ski.root.visible = true
        ski.root.position.set(v.x, skiHeight(i, now, reduced), v.z)
        ski.update(v.speed,v.yaw,now,reduced,chase.boarded[i])
      })
    }
    const airborne = r.mode === 'helicopter'
    this.signals.update(w, r, now, cam.position, reduced, w.zone === 3)
    this.shadow.visible = !chase && (airborne || r.mode === 'van')
    if (!chase && r.mode !== 'foot') {
      let craft = this.transports.get(r.mode)
      if (!craft) {
        craft = r.mode === 'helicopter'
          ? buildTransport(r.mode)
          : this.chaseVehicle(r.mode + '0', r.mode === 'boat' ? 'sea' : 'road')
        if (!craft.root.parent) this.root.add(craft.root)
        this.transports.set(r.mode, craft)
      }
      craft.root.visible = true
      craft.update(r, now, reduced)
      const v = transport(r, now)
      this.shadow.position.set(v.x, 0.032, v.z)
      this.shadow.rotation.z = -v.yaw
    }
    for (const [i, q] of r.officers.entries()) {
      const visible =
        (!chase || q.deployed) &&
        dist(cam.position, q) > 0.55 &&
        dist(cam.position, q) < 55 &&
        (q.deployed ||
          r.mode === 'boat' ||
          (r.mode === 'helicopter' ? age > 4.65 : r.mode === 'van' && age > 4.72))
      if (!visible) continue
      const unit = this.team[i] ??= member(this.root, i)
      const { actor, shaft, splash } = unit
      const g = actor.root
      g.visible = true
      const k = dist(g.position, q) > 3 ? 1 : f
      g.position.x += (q.x - g.position.x) * k
      g.position.z += (q.z - g.position.z) * k
      g.position.y += ((q.deployed ? up(q) : q.y) - g.position.y) * k
      g.rotation.y += angle(pi - q.yaw - g.rotation.y) * k
      const check = Object.values(r.hiding || {}).find((h) => h.officer === i)
      const reach =
        check?.opened === undefined
          ? 0
          : Math.sin(pi * clamp((now - check.opened) / (searchDoorMs * 0.62), 0, 1))
      actor.pose(
        age * (q.stride ? 11 : 3) + 1.932 * i,
        q.stride,
        0,
        q.alert ? 0 : 0.204 * Math.sin(age * 2 + i),
        reach,
        reach,
      )
      if (airborne && !q.deployed) {
        actor.thighs[0].rotation.x = -1.014
        actor.thighs[1].rotation.x = -0.721
        actor.shins[0].rotation.x = 0.85
        actor.shins[1].rotation.x = 0.701
      }
      shaft.visible = splash.visible = q.deployed && search && w.zone !== 3
      if (!shaft.visible) continue
      // Clip the centre ray against the same cover as the radar. Resample
      // on a turn or once per short interval, reusing the pooled meshes.
      if (now >= unit.aimAt || now < unit.aimAt - 140 || Math.abs(angle(q.yaw - unit.yaw)) > 0.32) {
        unit.aimAt = now + 140
        unit.yaw = q.yaw
        const max = q.task === 'track' ? 3.4 : 5.82
        const limit = beamRange(w, q, q.yaw, true, max)
        const length = limit < max ? limit * 0.82 : max
        const radius = length * 0.147
        const forward = Math.max(0, length - 0.14)
        shaft.position.set(0.11, 0.876, (length + 0.14) * 0.5)
        shaft.rotation.x = -Math.atan2(forward, 1.68)
        shaft.scale.set(radius, Math.hypot(1.68, forward), radius)
        splash.position.set(0.11, 0.036, length)
        splash.scale.set(radius * 1.78, radius * 3.4, 1)
      }
      if (splash.position.z < 0.42) shaft.visible = splash.visible = false
      shaft.material.color.setHex(q.alert ? 0xff694a : q.task === 'decoy' ? 0xd59bff :
        q.task === 'listen' || q.task === 'track' || q.task === 'check' ? 0xffb83d : 0xfff1bf)
      splash.material.color.copy(shaft.material.color)
    }
  }
}

function radar(w: World, i: number, yaw: number, now: number) {
  const map = document.getElementById('map') as HTMLCanvasElement
  const ctx = map.getContext('2d')!,
    r = w.raid!,
    p = w.people[i]
  ctx.clearRect(0, 0, map.width, map.height)
  ctx.save()
  ctx.translate(150, 100)
  const chase = r.pursuit
  const walking = chase?.kind === 'road' && p.seat < 0
  const scale = chase && !walking ? chase.kind === 'road' ? 2 : 2.4 : 9
  ctx.scale(scale, scale)
  if (chase?.kind === 'sea') yaw += chase.boarded[i] ? chase.craft[i].yaw : Math.PI
  ctx.rotate(-yaw)
  ctx.translate(-p.x, -p.z)
  const dot = (a: Point, radius: number, color: string) => {
    ctx.beginPath()
    ctx.arc(a.x, a.z, radius, 0, pi * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  if (chase?.kind === 'road') {
    ctx.beginPath()
    for (let x = p.x - 65; x <= p.x + 65; x += 2) ctx.lineTo(x, roadZ(x))
    ctx.strokeStyle = '#618192'
    ctx.lineWidth = 12
    ctx.stroke()
    ctx.strokeStyle = '#ebe1b2'
    ctx.lineWidth = 0.48
    ctx.setLineDash([3, 3])
    ctx.stroke()
    ctx.setLineDash([])
    if (p.x < 60) {
      ctx.fillStyle = '#618192'
      ctx.fillRect(-8, -34, 11.5, 52)
    }
    if(w.city){
      ctx.beginPath()
      for(const x of crossRoads){
        ctx.moveTo(x,summitZ)
        ctx.lineTo(x,roadZ(x))
      }
      for(const z of streets){
        ctx.moveTo(west,z)
        ctx.lineTo(east,z)
      }
      ctx.lineWidth=13.6
      ctx.strokeStyle='#618192'
      ctx.stroke()
      ctx.strokeStyle='#ebe1b2'
      ctx.setLineDash([3,3])
      ctx.lineWidth=.48
      ctx.stroke()
      ctx.setLineDash([])
    }
    for (const e of w.city?cityEntrances:entrances) {
      if (Math.abs(p.x - e.x) > 80) continue
      ctx.strokeStyle = '#36b894'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(e.x, e.z+1)
      ctx.lineTo(e.x, e.z-13)
      ctx.lineTo(e.center, e.z-13)
      ctx.stroke()
      dot(e, 2.3, '#66ffe1')
    }
    for (const t of w.traffic || []) dot(t, 1.35, '#d3c19d')
  }
  for (const fx of w.effects ?? []) if (fx.id === 28) dot(fx, 3.1, '#deecf89a')
  for (const o of r.officers) {
    if (!o.deployed || dist(o, p) > 16 + 182 / scale) continue
    ctx.beginPath()
    ctx.moveTo(o.x, o.z)
    for (let j = -4; j <= 4; j++) {
      const a = o.yaw + (viewAngle * j) / 4,
        d = beamRange(w, o, a, !!p.stance)
      ctx.lineTo(o.x + d * Math.sin(a), o.z - d * Math.cos(a))
    }
    const path = o.next && (w.scanUntil??0)>now ? o.next : null
    const diverted = o.task === 'decoy'
    const investigating = o.task === 'listen' || o.task === 'check' || o.task === 'track'
    ctx.fillStyle = o.alert ? '#ff554857' : diverted ? '#ca95ff42' : investigating ? '#ffbf434c' : '#ffa06427'
    ctx.fill()
    if(path) {
      ctx.save()
      ctx.beginPath()
      ctx.setLineDash([1.1,0.68])
      ctx.lineWidth=.46
      ctx.strokeStyle='#fff1ae'
      ctx.moveTo(o.x,o.z)
      ctx.lineTo(path.x,path.z)
      ctx.stroke()
      ctx.restore()
      dot(path,.48,'#ffda6a')
    }
    dot(o, 0.55, diverted ? '#e7afff' : investigating ? '#ffcc58' : '#ff7160')
  }
  for (const c of r.cover) {
    if (dist(c, p) > 2 + 182 / scale) continue
    ctx.save()
    ctx.translate(c.x, c.z)
    ctx.rotate(c.facing || 0)
    ctx.shadowColor = '#60ffcc'
    const blocked = guarded(w, c) || occupant(w, c)
    ctx.shadowBlur = blocked ? 0 : 9
    ctx.fillStyle = blocked ? '#92a0ae' : '#63f9dc'
    ctx.fillRect(-coverWidth / 2, -coverDepth / 2, coverWidth, coverDepth)
    ctx.shadowBlur = 0
    ctx.fillStyle = '#132637'
    for (let n = 0; n < 3; n++) ctx.fillRect(-0.84 + n * 0.61, -0.4, 0.32, 0.8)
    ctx.restore()
  }
  for (const v of w.fleet || [w.van]) {
    ctx.save()
    ctx.translate(v.x, v.z)
    ctx.rotate(v.yaw)
    ctx.fillStyle = '#a2c0ce'
    ctx.fillRect(-1, -2.45, 2, 4.9)
    ctx.restore()
  }
  if (chase) {
    for (const q of chase.police) {
      dot(q, 2.6, '#f4f1ec')
      dot(q, 2.1, '#ef483c')
    }
    if (chase.kind === 'sea') for (const q of chase.craft) dot(q, 1.45, '#55ccee')
  } else if (r.mode !== 'foot') {
    const q = transport(r, now)
    dot(q, 1.23, '#f8faff')
    dot(q, 0.89, '#4189ff')
    dot(q, 0.47, '#f64f39')
  }
  for (const a of w.people) if (a !== p && !a.arrestedAt) dot(a, 0.383, '#9ac5c6')
  if (w.zone !== 3) mapSignals(ctx, w, r, i, now, scale)
  if ((!chase || walking) && !r.hidden[i]) {
    const q = raidTarget(w, i)
    ctx.setLineDash([0.36, 0.35])
    ctx.lineWidth = 0.196
    ctx.strokeStyle = '#ffcf47'
    ctx.beginPath()
    ctx.moveTo(p.x, p.z)
    ctx.lineTo(q.x, q.z)
    ctx.stroke()
    dot(q, 0.45, '#ffcf47')
  }
  ctx.restore()
  ctx.fillStyle = '#63f9dc'
  ctx.strokeStyle = '#061a24'
  ctx.lineWidth = 2.25
  ctx.beginPath()
  ctx.moveTo(150, 87)
  ctx.lineTo(160, 111)
  ctx.lineTo(150, 106)
  ctx.lineTo(140, 111)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
}

function alertBanner(parent: HTMLElement) {
  const a = document.createElement('div')
  a.id = 'raid'
  a.innerHTML = `<style>
    #fp.chaseFilm :is(#pedals,#aux,#joystick,#use,.cross,#gauge,#action,#guide,#journey,#map,.vitals,#pocket){display:none!important}
    #fp.chaseFilm #raid section{top:auto;bottom:max(11%,var(--strip-height));border-bottom:2px solid #ffbb4b}
    #fp.chaseFilm #raid:before{background:linear-gradient(#06121f 0 5%,transparent 5% 95%,#06121f 95%);animation:none;opacity:1}
    #fp.carChase .cross,#fp.raiding.driving .cross{display:none}
    #fp.carChase #raid small{white-space:nowrap}
    #fp.carChase.inAlley #raid em{top:70%}
    #fp.carChase.inAlley #action{top:83%}
    @media(min-width:710px){#fp.carChase.inAlley #raid em{top:51%}}
    #fp.carChase #action{top:74%}
    #fp.carChase #use:not([hidden]){border:2px solid #77ffe1}
    #fp.hiding #action{top:79%}
    #fp.inCover .cross,#fp.hiding :is(#joystick,#partyActions,#gauge){display:none!important}
    #fp.raiding :is(#notice,#navpoint){display:none!important}
    #fp.raiding #journey{border-left-color:#ff785c}
    #fp.raiding #map{border-color:#ffce67}
    #fp.raiding #raid{inset:0;pointer-events:none;--signal:#ff644e;box-shadow:inset 0 0 68px #ff392929,inset 0 4px var(--signal)}
    #raid section{position:absolute;display:grid;grid-template-columns:1fr auto;align-items:center;left:50%;top:var(--top);transform:translateX(-50%);background:#0c1d30f5;color:#fff8e4;overflow:hidden;border-radius:10px;min-width:264px;box-shadow:0 5px 20px #08142768}
    #raid section>div{padding:9px 16px 12px}
    #raid small{display:block;text-transform:uppercase;color:var(--signal);font-size:11px;letter-spacing:1.9px;line-height:1.25}
    #raid strong,#raid b{font:900 30px/1.04 'Barlow Condensed',sans-serif;display:block;text-transform:uppercase;white-space:nowrap}
    #raid b{border-left:1px solid #ffffff38;font-size:33px;min-width:67px;text-align:center;margin:0 8px 4px 0;font-variant-numeric:tabular-nums}
    #raid span{position:absolute;bottom:0;left:0;right:0;background:#556775;height:5px}
    #raid i{display:block;height:100%;background:var(--signal);transform-origin:left}
    #raid em{display:block;position:absolute;left:50%;top:28%;transform:translateX(-50%);border-radius:6px;background:#142336e3;color:#ffcf47;padding:5px 10px;font:800 18px/1.1 'Barlow Condensed',sans-serif;white-space:nowrap}
    #raid em:empty{display:none}
    #raid small{white-space:nowrap}
    #fp.raiding #raid[data-state=search]{--signal:#ffca5f;box-shadow:inset 0 4px var(--signal)}
    #raid[data-state=search] section{background:#382615f5}
    #raid em{width:max-content;max-width:calc(100vw - 24px);white-space:normal;text-align:center;text-wrap:balance}
    #fp.raiding #raid[data-state=hidden]{--signal:#6df0c7;box-shadow:inset 0 4px #41c9ad}
    #fp.raiding #raid[data-state=seen]{--signal:#ff705d;box-shadow:inset 0 0 100px #f32c2557,inset 0 5px #f23d37}
    #raid[data-state=seen] section{background:#481d25f5}
    #raid[data-state=warning]::before{content:'';position:absolute;inset:0;background:linear-gradient(100deg,#ed32274d,transparent 23%,transparent 77%,#3a8aff5e);border-top:5px solid #338bff;opacity:.84}
    @media(prefers-reduced-motion:no-preference){#raid[data-state=warning]::before{animation:beacon .93s alternate infinite ease-in-out}}
    @keyframes beacon{to{opacity:.17}}
    @media(max-width:1030px){
      #fp.raiding #journey{max-width:31%}
      #raid section{min-width:0}
      #raid strong{font-size:24px}
      #raid b{font-size:26px;min-width:45px}
      #raid small{font-size:10px;letter-spacing:1px}
      #raid section>div{padding:8px 10px 10px}
    }
    @media(max-width:710px) and (min-height:476px){
      #fp.raiding #journey{max-width:calc(100% - 198px)}
      #fp.raiding #where{display:block;line-height:1.25;margin-bottom:3px}
      #raid section{top:calc(var(--top) + 148px)}
      #raid em{top:calc(var(--top) + 212px)}
    }
    @media(max-width:360px) and (orientation:portrait){
      #fp.raiding #journey{max-width:calc(100% - 186px);padding:7px}
      #fp.raiding #task{font-size:18px}
    }
    @media(max-height:475px) and (orientation:landscape){
      #fp.touch.driving.raiding.carChase:has(#rideToggle) #gauge{right:calc(var(--right) + 142px)}
    }
    @media(max-height:475px){
      #raid section>div{padding:6px 8px 9px}
      #raid strong{font-size:20px}
      #raid small{font-size:9px}
      #raid em{top:23%;font-size:15px}
    }
  </style><section><div><small></small><strong role="status"></strong></div><b></b><span><i></i></span></section><em></em>`
  parent.append(a)
  return a
}

export function raidHUD(w: World, i: number, now: number, yaw: number) {
  const fp = document.getElementById('fp'),
    r = w.raid,
    p = w.people[i]
  if (!fp) return
  let a = document.getElementById('raid')
  const hide = r?.hiding?.[i]
  const road = r?.pursuit?.kind === 'road'
  fp.classList.toggle('chaseFilm', road && w.zone === 1 && !!p && p.seat >= 0 && !r?.escaped?.[i])
  fp.classList.toggle('carChase', road && !!p && p.seat >= 0)
  fp.classList.toggle('inAlley', !!p && p.seat >= 0 && !!r?.pursuit?.roads?.[vehicleIndex(w, p.seat)]?.hide)
  fp.classList.toggle('inCover', !!hide)
  fp.classList.toggle('hiding', !!hide?.inside)
  fp.classList.toggle('raiding', !!r)
  if (!r || !p) {
    a?.remove()
    return
  }
  a ??= alertBanner(fp)
  const warning = w.zone === 1,
    done = w.zone === 3,
    hidden = r.hidden[i],
    exposure = r.exposure[i]
  const mode = { van: 'Armoured van', helicopter: 'Helicopter', foot: 'Foot patrol', boat: 'Patrol boat' }[
    road && p.seat < 0 ? 'foot' : r.mode
  ]
  const seconds = Math.max(0, Math.ceil(((warning ? r.searchAt : w.limit) - now) / 1000))
  // Compose the final cue before touching the DOM. The generic countdown,
  // pursuit and special-case hints otherwise overwrite each other each frame.
  const fields: Record<string, string> = {}
  const text = (selector: string, value: string) => { fields[selector] = value }
  const chase = r.pursuit,
    sea = chase?.kind === 'sea',
    escaped = r.escaped?.[i],
    spot = nearbySpot(w, p)
  let state =
    hide?.officer !== undefined ? 'seen' : done || hidden || escaped ? 'hidden' : warning ? 'warning' : 'seen'
  const level = r.tier === 2 ? 'High Sus' : r.tier === 1 ? 'On alert' : 'SWAT'
  text('small', done ? 'SWAT' : warning ? level + '  /  ' + mode : 'Detection  /  ' + Math.round(exposure) + '%')
  text(
    'strong',
    done
      ? 'Search over'
      : warning
        ? hidden
          ? 'Stay low'
          : 'Hide now'
        : hidden
          ? 'Out of sight'
          : 'Break sight!',
  )
  text('b', seconds + 's')
  const gauge = warning
    ? clamp((r.searchAt - now) / (r.searchAt - r.started), 0, 1)
    : done
      ? 1
      : exposure / 100
  let fill = gauge
  const to = raidTarget(w, i),
    diff = angle(toward(p, to) - yaw),
    gap = dist(p, to)
  text(
    'em',
    done || hidden
      ? ''
      : gap < 0.46
        ? fp.classList.contains('touch')
          ? 'Tap Crouch or Lie down'
          : keys.prompt('C  Crouch   ·   Z  Lie down')
        : (diff < -0.5 ? '◀ ' : diff > 0.5 ? '▶ ' : '▲ ') + 'Cover  ·  ' + Math.ceil(gap) + ' m',
  )
  if (chase && !sea && p.seat >= 0 && !done) {
    const k = vehicleIndex(w, p.seat)
    const search = chase.roads?.[k],
      h = search?.hide
    const v = w.fleet?.[k] || w.van
    const target = w.city&&r.interrupted!=='hunt'?search?.destination??escapeDoor(v):closestEntrance(v, r.interrupted === 'hunt' ? 230 : stopX(w.trip) + 23)
    const canTurn = !!nearbyEntrance(v)
    const driver = atWheel(w, p.seat)
    const turnHint = !driver
      ? 'Tell the driver to turn'
      : !fp.classList.contains('touch')
        ? keys.prompt('Steer in or press E')
        : fp.querySelector('#use.pressed')
          ? 'Release assist · tap Take alley'
          : 'Steer in or tap Take alley'
    const noise = (search?.noiseUntil || 0) > now
    const waiting = h && now - h.start >= turnMs
    const haveCover = hidden && !warning && !escaped
    const progress = chase.progress[i]
    const close = chase.gap[i] < 12
    const heading = angle(toward(v, target) - v.yaw)
    state = warning ? 'warning' : escaped || haveCover ? 'hidden' : 'seen'
    text(
      'strong',
      escaped
        ? 'Lost them!'
        : warning
          ? 'SWAT incoming'
          : h
            ? !waiting
              ? 'Taking cover'
              : noise
                ? 'Phone heard!'
                : haveCover
                  ? 'Stay quiet'
                  : (search?.search || 0) > now
                    ? 'SWAT sweeping'
                    : 'Cut the engine!'
            : haveCover
              ? 'Out of sight'
              : now - r.searchAt < 3100
                ? 'Lose SWAT!'
                : close
                  ? 'Too close!'
                  : 'Lose SWAT!',
    )
    text(
      'small',
      escaped
        ? 'All clear'
        : warning
          ? r.tier ? level + ' · roadblocks' : 'Armoured van'
          : haveCover
            ? 'Escape  /  ' + Math.round(progress * 100) + '%'
            : 'Risk ' + Math.round(exposure) + '%  ·  ' + chase.gap[i] + 'm',
    )
    text(
      'em',
      escaped
        ? h?.exit
          ? 'Rejoining the road'
          : 'Waiting for crew'
        : warning
          ? ''
          : noise
            ? (p.phoneNoise || 0) > now
              ? 'Check your phone!'
              : 'Phone heard in your ride!'
            : h
              ? !waiting
                ? driver
                  ? 'Release gas'
                  : 'Taking cover with your driver'
                : haveCover
                  ? progress > 0
                    ? 'Keep quiet · ' + Math.ceil(((1 - progress) * escapeMs) / 1000) + 's'
                    : 'Wait out the sweep'
                  : driver
                    ? 'Release gas · stay quiet'
                    : 'Keep quiet'
              : haveCover
                ? 'Keep your distance'
                : canTurn
                  ? turnHint
                  : (heading < -0.4 ? '◀ ' : heading > 0.4 ? '▶ ' : '▲ ') +
                    'Alley · ' +
                    Math.round(dist(v, target)) +
                    ' m',
    )
    fill = warning ? gauge : haveCover || escaped ? progress : exposure / 100
  } else if (chase && sea && !done) {
    const moving = chase.boarded[i]
    text('strong', escaped ? 'Lost them!' : !moving ? 'Board jet ski' : 'Lose the boats')
    text(
      'small',
      escaped
        ? 'Clear'
        : !moving
          ? 'SWAT / Patrol boats'
          : 'SWAT · ' + chase.gap[i] + ' m · ' + Math.round(exposure) + '%',
    )
    text(
      'em',
      escaped
        ? 'Waiting for crew'
        : !moving
          ? fp.classList.contains('touch') ? 'Tap Board jet ski' : keys.prompt('Press E to board')
          : hidden
            ? 'Keep the gap! · ' + Math.round(chase.progress[i] * 100) + '%'
            : 'Get ' + (32 + ((p.phoneNoise || 0) > now ? 8 : 0)) + ' m ahead · hold for 3s',
    )
    fill = hidden ? chase.progress[i] : exposure / 100
  } else if (!done) {
    const ringing = (p.phoneNoise || 0) > now
    if (hide?.inside) {
      const entering = now < hide.start + enterMs
      const checking = hide.officer !== undefined
      const opening = hide.opened !== undefined
      const leaving = hide.exit !== undefined
      text(
        'strong',
        opening
          ? 'Found you!'
          : leaving
            ? 'Getting out'
            : checking
              ? 'SWAT closing in'
              : entering
                ? 'Getting in'
                : 'Out of sight',
      )
      text(
        'em',
        opening
          ? 'Get ready to run'
          : leaving
            ? 'Break their line of sight'
            : checking
              ? ringing
                ? 'They heard your phone!'
                : 'Get out before they arrive!'
              : ringing
                ? 'They can hear your phone!'
                : entering
                  ? ''
                  : 'Inside ' + hide.spot.kind,
      )
    } else if (escaped) {
      text('strong', warning ? 'Crew targeted' : 'Lost them!')
      text('em', warning ? 'You are clear' : '')
    } else if (ringing) text('em', 'They can hear your phone!')
    else if (spot && guarded(w, spot)) text('em', 'Door blocked · run!')
    else if (spot && enclosed(spot))
      text(
        'em',
        occupant(w, spot)
          ? 'Occupied · find other cover'
          : (fp.classList.contains('touch') ? 'Tap Hide' : keys.label('KeyE')) + ' · Enter ' + spot.kind,
      )
    else if (spot && !p.stance) text('em', 'Hide · ' + spot.kind + ' · crouch')
    else if (spot && hidden) text('em', 'Hidden · ' + spot.kind)
    else if (!hidden && !warning && r.spotted?.[i]) text('em', 'Spotted · run and break sight')
    else if (!hidden)
      text(
        'em',
        gap < 0.54
          ? 'Crouch to hide'
          : (diff < -0.5 ? '◀ ' : diff > 0.5 ? '▶ ' : '▲ ') + 'Shelter · ' + Math.ceil(gap) + ' m',
      )
  }
  if (chase?.kind === 'road' && p.seat < 0 && !done) {
    if (escaped) {
      text('small', 'Clear')
      text('strong', warning ? 'Crew targeted' : 'Lost them!')
      text('em', 'Waiting for crew')
      text('b', '')
      fill = 1
    } else if (!warning && hidden && !r.clues?.[i] && hide?.officer === undefined && (p.phoneNoise || 0) <= now) {
      const progress = chase.progress[i]
      text('small', 'Escape in')
      text('b', Math.max(1, Math.ceil(7.2 * (1 - progress))) + 's')
      fill = progress
      if (!hide?.inside) text('em', 'Stay out of sight')
    }
  }
  const cue = raidCue(w, i, now, yaw, fp.classList.contains('touch'))
  if (cue) {
    if (cue.heading) text('strong', cue.heading)
    if (cue.state) state = cue.state
    text('em', cue.note)
  }
  if (a.dataset.state !== state) a.dataset.state = state
  for (const [selector, value] of Object.entries(fields)) {
    const el = a.querySelector(selector)!
    if (el.textContent !== value) el.textContent = value
  }
  const progress = 'scaleX(' + fill.toFixed(3) + ')'
  const bar = a.querySelector('i')!
  if (bar.style.transform !== progress) bar.style.transform = progress
  if (now - Number(a.dataset.drawn || -200) > 90 || now < Number(a.dataset.drawn)) {
    radar(w, i, yaw, now)
    a.dataset.drawn = String(now)
  }
}
