import * as T from 'three'
import { box, ball, group, line, ring, tube } from '../art'
import { boosting, bracing, braceWindow, tideStarts, island } from '../../shared/festival/bumper'
import { tireSlip } from './bumper-effects'
import {
  rubber,
  steel,
  amber,
  midnight,
  cyan,
  red,
  shell,
  clamp,
  paintOf,
  tau,
  ModelKit,
  type BasinFrame,
} from './bumper-art'

const haze = 0x9281bf
const metal = 0x52668f,
  ink = 0x111725
const up = new T.Vector3(0, 1, 0)
const target = new T.Vector3(),
  joint = new T.Vector3()
const smooth = T.MathUtils.smoothstep

// This is the near-field version of the cart. Its wheel, sleeves, cowl,
// warning lights and bumper are all rendered in the arena, at driver scale.
export class Cockpit {
  private shell: T.Group
  private swivel: T.Group
  private hands: T.Group[] = []
  private sleeves: T.Group[] = []
  private lamps: T.Mesh[] = []
  private boostStrip: T.Mesh[] = []
  private nose: T.Mesh
  private number: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private decals: T.CanvasTexture[] = []
  private tilt: T.Group
  constructor(scene: T.Scene, kit: ModelKit) {
    const root = (this.shell = group(scene))
    const body = group(root)
    // Padded shoulders wrap around the steel pan. Keep the actual nose the
    // same distance from the driver as the authoritative collision circle.
    const nose = (this.nose = kit.mesh(
      root,
      new T.SphereGeometry(1, 36, 20),
      new T.MeshStandardMaterial({ color: red, roughness: 0.36, metalness: 0.14 }),
    ))
    nose.position.set(0, 0.524, -0.387)
    nose.scale.set(0.713, 0.252, 0.674)
    for (const side of [-1, 1]) {
      box(body, midnight, side * 0.595, 0.54, 0.076, 0.189, 0.277, 1.18, 1)
      box(body, rubber, side * 0.577, 0.686, 0.196, 0.212, 0.076, 1.16, 1)
      box(body, steel, side * 0.512, 0.589, -0.289, 0.081, 0.077, 0.686, 1)
      line(body, amber, [side * 0.506, 0.603, -0.795], [side * 0.637, 0.593, -0.508], 0.018)
      line(body, shell, [side * 0.251, 0.728, -0.32], [side * 0.286, 0.701, -0.688], 0.026)
      line(body, shell, [side * 0.286, 0.701, -0.688], [side * 0.312, 0.647, -0.862], 0.026)
      box(body, metal, side * 0.415, 0.736, -0.427, 0.218, 0.074, 0.331, 1)
      for (let n = 0; n < 5; n++) box(body, ink, side * 0.415, 0.779, -0.514 + n * 0.046, 0.146, 0.017, 0.025)
    }
    box(body, ink, 0, 0.711, -0.496, 0.613, 0.234, 0.243, 1)
    box(body, metal, 0, 0.827, -0.578, 0.515, 0.117, 0.098, 1)
    box(body, rubber, 0, 0.838, -0.564, 0.49, 0.106, 0.116, 1)
    line(body, metal, [0, 0.532, -0.475], [0, 0.938, -0.485], 0.051)
    for (let j = -2; j <= 2; j++) {
      const strip = box(root, cyan, j * 0.081, 0.843, -0.498, 0.067, 0.048, 0.018, 1)
      this.boostStrip.push(strip)
    }
    kit.pack(body)
    this.tilt = group(root, 0, 0.936, -0.438)
    this.tilt.rotation.x = -0.381
    this.swivel = group(this.tilt)
    const rim = group(this.swivel)
    ring(rim, ink, 0, 0, 0, 0.21, 0.033)
    ring(rim, metal, 0, 0, -0.022, 0.215, 0.016)
    for (const side of [-1, 1]) {
      line(rim, rubber, [0, 0, 0], [side * 0.196, 0.02, 0], 0.03)
      line(rim, steel, [side * 0.077, 0.004, 0.019], [side * 0.162, 0.014, 0.02], 0.013)
      ball(rim, amber, side * 0.097, 0.008, 0.036, 0.011, 0.011, 0.008)
    }
    line(rim, rubber, [0, -0.067, 0], [0, -0.198, 0], 0.031)
    tube(rim, metal, 0, 0, 0.019, 0.089, 0.04).rotation.x = Math.PI / 2
    tube(rim, ink, 0, 0, 0.046, 0.081, 0.035).rotation.x = Math.PI / 2
    box(rim, amber, 0, 0.209, 0.001, 0.035, 0.069, 0.071, 1)
    for (const i of [-1, 1]) {
      box(rim, shell, i * 0.029, 0.205, 0.001, 0.008, 0.066, 0.066)
      for (let k = 0; k < 4; k++) {
        const a = i * (0.263 + k * 0.117)
        box(rim, 0x334262, 0.21 * Math.sin(a), 0.21 * Math.cos(a), 0, 0.004, 0.066, 0.066).rotation.z = -a
      }
    }
    kit.pack(rim)
    for (let h = 0; h < 3; h++) {
      const led = ball(this.swivel, amber, (h - 1) * 0.035, 0.043, 0.067, 0.013, 0.008, 0.005)
      this.lamps.push(led)
    }
    this.decals = Array.from({ length: 6 }, (_, i) =>
      kit.paint(148, 88, (c) => {
        c.fillStyle = '#111725'
        c.fillRect(0, 0, 148, 88)
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = '#fff5db'
        c.font = '900 94px "Barlow Condensed",sans-serif'
        c.fillText(String(i + 1).padStart(2, '0'), 74, 46)
      }),
    )
    this.number = kit.mesh(
      this.swivel,
      new T.PlaneGeometry(0.094, 0.055),
      new T.MeshBasicMaterial({ map: this.decals[0] }),
    )
    this.number.position.set(0, -0.006, 0.066)
    for (const side of [-1, 1]) {
      const hand = group(this.swivel, side * 0.21, 0.023, 0.005)
      this.hands.push(hand)
      box(hand, ink, 0, 0, 0.008, 0.107, 0.151, 0.106, 1)
      // Layer knuckles around the actual rotating rim. The thumb returns
      // over the hub and the wrist stays connected at either steering lock.
      box(hand, shell, side * 0.009, 0.006, 0.05, 0.087, 0.112, 0.046, 1)
      box(hand, red, side * 0.007, 0.013, 0.075, 0.071, 0.037, 0.009, 1)
      for (const j of [-1, 0, 1, 2]) {
        const y = -0.014 + j * 0.027
        box(hand, 0x334164, side * 0.04, y, -0.012, 0.047, 0.024, 0.095, 1)
        box(hand, steel, side * 0.064, y, 0.018, 0.008, 0.016, 0.024, 1)
      }
      ball(hand, ink, -side * 0.04, 0.012, 0.042, 0.034, 0.061, 0.032)
      ball(hand, shell, -side * 0.05, 0.021, 0.047, 0.021, 0.043, 0.027)
      box(hand, rubber, 0, -0.062, 0.012, 0.115, 0.047, 0.125, 1)
      box(hand, amber, 0, -0.062, 0.076, 0.088, 0.014, 0.01)
      kit.pack(hand)
      const sleeve = group(root)
      this.sleeves.push(sleeve)
      tube(sleeve, midnight, 0, 0, 0, 0.074, 1, 0.788)
      tube(sleeve, steel, 0, 0.259, 0, 0.066, 0.05)
      tube(sleeve, red, 0, 0.313, 0, 0.069, 0.053)
      tube(sleeve, ink, 0, 0.428, 0, 0.069, 0.167)
      kit.pack(sleeve)
    }
  }
  draw(f: BasinFrame, camera: T.PerspectiveCamera, pos: T.Vector3, yaw: number, steer: number, id: number) {
    const car = f.event.data.cars[id]
    const { time: t, w, h, reduced } = f
    const speed = Math.hypot(car.vx, car.vz)
    const burst = boosting(car, t)
    const guard = bracing(car, t) ? clamp((car.brace! - t) / braceWindow) : 0
    const lean = reduced ? 0 : Math.sin(guard * Math.PI)
    const surge = burst ? smooth(car.turbo - t, 0, 142) : 0
    const age = clamp(t - (car.hurt ?? -3000), 0, 400)
    const hit = reduced ? 0 : Math.sin(age * 0.036) * (1 - age / 400) ** 2
    const skid = reduced ? 0 : tireSlip(car, t)
    let rebound = 0
    if (!reduced) {
      for (const e of f.event.data.events) {
        if ((e.from !== id && e.to !== id) || e.kind === 'charge' || e.kind === 'tide') continue
        const age = (t - e.at) / 230
        if (age >= 0 && age < 1) rebound = Math.sin(age * Math.PI * 2) * (1 - age)
      }
    }
    const pitch = !reduced ? hit * 0.031 + surge * 0.021 - lean * 0.028 - rebound * 0.033 : 0
    const bounce = reduced ? 0 : Math.cos(t * 0.023) * clamp(speed / 8) * 0.004
    const narrow = clamp((1.29 - w / h) / 0.8)
    this.shell.position.copy(pos)
    this.shell.position.y += bounce
    this.shell.rotation.y = -yaw
    this.shell.rotation.z = reduced ? 0 : steer * 0.012 + skid * 0.044
    const paint = this.nose.material as T.MeshStandardMaterial
    paint.color.setHex(paintOf(id))
    paint.emissive.setHex(guard ? amber : 0)
    paint.emissiveIntensity = guard ? 0.22 + guard * 0.24 : 0
    this.number.material.map = this.decals[id]
    this.tilt.position.y = 0.944 + 0.014 * hit - 0.012 * lean
    this.tilt.position.z = -0.438 - 0.028 * lean + 0.03 * rebound
    this.swivel.rotation.z = -steer * 0.851
    this.shell.updateMatrixWorld(true)
    this.hands.forEach((hand, j) => {
      hand.getWorldPosition(joint)
      this.shell.worldToLocal(joint)
      joint.y -= 0.05
      target.set((j ? 1 : -1) * 0.357, 0.592, 0.1)
      const sleeve = this.sleeves[j]
      sleeve.position.lerpVectors(target, joint, 0.5)
      sleeve.scale.y = target.distanceTo(joint)
      sleeve.quaternion.setFromUnitVectors(up, joint.sub(target).normalize())
    })
    this.lamps.forEach((light, j) => (light.visible = car.hp > j))
    const count = (guard || clamp(1 - (car.ready - t) / 3650)) * 5
    this.boostStrip.forEach((light, j) => (light.visible = j < count))
    camera.position
      .set(0, 1.481 + narrow * 0.065 + 0.05 * hit, 0.193 - narrow * 0.038)
      .applyQuaternion(this.shell.quaternion)
      .add(this.shell.position)
    camera.rotation.set(
      -0.211 + 0.064 * narrow + pitch,
      -yaw - (reduced ? 0 : 0.044 * steer),
      reduced ? 0 : hit * 0.059 + steer * 0.017 + skid * 0.026,
      'YXZ',
    )
    camera.aspect = w / h
    camera.fov = 70 + 31 * narrow + (reduced ? 0 : 8 * surge)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
  }
}

// At eye level all four sides of the pier can pass through the windscreen.
export class Promenade {
  private sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>
  private flag: T.Group
  private diamond: T.Mesh
  private blanket: T.Mesh
  constructor(scene: T.Scene, kit: ModelKit, low: boolean) {
    this.sky = kit.mesh(
      scene,
      new T.SphereGeometry(158, 32, 22),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { night: { value: 0 } },
        vertexShader: `varying vec3 dir;
     void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: `varying vec3 dir;uniform float night;
     void main(){
       vec3 d=normalize(dir);float v=clamp(d.y*1.63,0.,1.);
       vec3 morning=mix(vec3(1.,.457,.23),vec3(.165,.094,.366),pow(v,.62));
       vec3 late=mix(vec3(.42,.145,.272),vec3(.027,.039,.136),pow(v,.56));
       vec3 rgb=mix(morning,late,night);
       float s=distance(d,normalize(vec3(.34,.196,.84)));
       rgb+=vec3(1.,.73,.39)*( (1.-smoothstep(.096,.104,s))+.39*exp(-s*5.8))*(1.-night*.91);
       gl_FragColor=vec4(rgb,1.);
       #include <colorspace_fragment>
     }`,
      }),
    )
    this.sky.renderOrder = -6
    const blocks = group(scene)
    for (let k = 0; k < 64; k++) {
      const a = group(blocks)
      a.rotation.y = (k * tau) / 64
      const h = 3 + Math.sin(k * 12.4) ** 2 * 4 + Math.cos(k * 13.1) ** 2 * 6
      const far = 41 + 6 * Math.sin(k * 1.2)
      box(a, k % 2 ? haze : 0x495283, 0, h / 2 - 1.54, -far, 4.73, h, 7)
      if (k % 4 === 0) box(a, midnight, 0, h - 0.87, -far, 0.13, 3.23, 0.13)
      if (!low || !(k % 2))
        for (let j = 0; j < 3; j++)
          box(a, j === 2 || k % 2 ? 0x593969 : 0xffbd6f, 0, h - 2.87 - j * 1.68, -far + 3.54, 3.6, 0.59, 0.05)
    }
    for (let i = 0; i < 24; i++) {
      if (i <= 5 || i >= 19) continue
      const pier = group(blocks)
      pier.rotation.y = (i * tau) / 24
      const color = [0xef554e, 0x4184a9, 0xb45892, 0x27b496][i % 4]
      const stand = i % 2 === 0
      if (stand) {
        box(pier, 0x50365b, 0, -0.677, -18.5, 7.822, 1.535, 5.19)
        box(pier, color, 0, 0.61, -17.873, 5.524, 1.278, 2.43)
        box(pier, 0x643751, 0, 1.277, -17.81, 5.948, 0.175, 2.922)
        for (const s of [-1, 1]) {
          line(pier, steel, [s * 2.618, 1.285, -17.179], [s * 2.618, 3.27, -17.179], 0.073)
          for (let j = 0; j < 4; j++)
            ball(
              pier,
              [amber, cyan, red, shell][j],
              s * (j + 0.5) * 0.55,
              1.92 + 0.293 * (j % 3),
              -18.27,
              0.224,
              0.326,
              0.224,
            )
        }
        for (let j = 0; j < 11; j++) {
          const xx = (j - 5) * 0.549
          box(pier, j % 2 ? color : shell, xx, 3.497, -17.814, 0.56, 0.251, 3.4).rotation.x = -0.261
          box(pier, j % 2 ? color : shell, xx, 2.928, -16.2, 0.556, 0.488, 0.116)
        }
      } else {
        line(pier, 0x583548, [0, -1.777, -17.744], [0, 6.15, -17.744], 0.146)
        for (const s of [-1, 1])
          box(pier, s === 1 ? amber : color, s * 0.689, 5.71, -17.744, 1.312, 0.723, 0.074)
      }
    }
    for (let k = 0; k < 16; k++) {
      const arc = group(blocks),
        turn = tau / 16
      arc.rotation.y = k * turn
      const px = -17 * Math.sin(turn),
        pz = -17 * Math.cos(turn)
      line(arc, midnight, [0, 6.3, -17], [px, 5.18, pz], 0.021)
      for (let j = 0; j < 6; j++) {
        const mix = j / 6
        ball(
          arc,
          j % 2 ? amber : shell,
          px * mix,
          6.19 - 1.12 * mix,
          -17 + (pz + 17) * mix,
          0.077,
          0.102,
          0.077,
        )
      }
    }
    kit.pack(blocks)
    this.flag = group(scene)
    this.diamond = kit.mesh(
      this.flag,
      new T.OctahedronGeometry(0.276),
      new T.MeshBasicMaterial({ color: cyan }),
    )
    this.diamond.position.y = 1.577
    this.blanket = kit.mesh(
      this.flag,
      new T.CylinderGeometry(1, 1, 0.4, 46, 1, true),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.25,
        color: cyan,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    this.blanket.position.y = 0.25
  }
  draw(f: BasinFrame, eye: T.Vector3) {
    this.sky.material.uniforms.night.value = smooth(f.time, 0, 46000)
    this.flag.visible = f.time >= tideStarts && !f.event.data.finish
    if (this.flag.visible) {
      const spot = island(f.event.data)
      this.flag.position.set(spot.x, 0, spot.z)
      // The marker floats at eye height. Stow it before it can pass
      // through the windscreen, leaving the painted safe zone in view.
      const distance = Math.hypot(eye.x - spot.x, eye.z - spot.z)
      this.diamond.visible = distance > 1.2
      this.diamond.scale.setScalar(smooth(distance, 1.2, 2.4))
      this.diamond.position.y = f.reduced ? 1.55 : 1.55 + 0.15 * Math.sin(f.time / 291)
      this.diamond.rotation.y = f.reduced ? 0 : f.time * 0.003
      this.blanket.scale.set(spot.r, 1, spot.r)
    }
  }
}
